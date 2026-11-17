using System.Diagnostics;
using System.Reflection;
using System.Text;
using System.Text.Json;

namespace MedalModPatcher;

public enum Status { MedalNotFound, NotInstalled, Installed, NeedsRepair }

/// <summary>Install, repair and uninstall logic, shared by the window and the command line.</summary>
public static class Installer
{
    public static readonly string MedalDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Medal");
    public static readonly string Resources = Path.Combine(MedalDir, "current", "resources");
    public static readonly string DataDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "MedalMod");
    /// <summary>MedalMod's update hook runs this copy after every Medal update</summary>
    public static readonly string InstalledExe = Path.Combine(DataDir, "MedalModPatcher.exe");

    static readonly string Loader = Path.Combine(Resources, "app");
    static readonly string InstalledDist = Path.Combine(DataDir, "dist");
    static readonly string ConfigFile = Path.Combine(DataDir, "patcher.json");
    static readonly string[] DistFiles = ["main.js", "preload.js", "renderer.js"];

    public static Action<string> Log = _ => { };

    /// <param name="Installed">set by Install, cleared by Uninstall; tells "Medal updated" apart from "never installed"</param>
    /// <param name="DevDist">when set, the loader points at this folder instead of the embedded copy</param>
    record Config(bool Installed = false, string? DevDist = null);

    static Config ReadConfig()
    {
        try { return JsonSerializer.Deserialize<Config>(File.ReadAllText(ConfigFile)) ?? new(); }
        catch { return new(); }
    }

    static void WriteConfig(Config c)
    {
        Directory.CreateDirectory(DataDir);
        File.WriteAllText(ConfigFile, JsonSerializer.Serialize(c));
    }

    static string Res(string name) => Path.Combine(Resources, name);

    public static Status GetStatus()
    {
        if (!Directory.Exists(Resources)) return Status.MedalNotFound;
        var installed = File.Exists(Path.Combine(Loader, "index.js")) && File.Exists(Res("_app.asar")) && !File.Exists(Res("app.asar"));
        if (installed) return Status.Installed;
        // a Medal update replaces the whole `current` folder, bringing back app.asar and dropping our loader
        return ReadConfig().Installed ? Status.NeedsRepair : Status.NotInstalled;
    }

    public static string? DevDist => ReadConfig().DevDist;

    /// <summary>Install and Repair are the same operation; running it twice is harmless.</summary>
    /// <param name="devDist">point the loader at a development build folder (kept for later repairs)</param>
    /// <param name="clearDevDist">go back to the embedded build</param>
    public static void Install(string? devDist = null, bool clearDevDist = false)
    {
        if (!Directory.Exists(Resources)) throw new InvalidOperationException($"Medal was not found in {MedalDir}.");

        var config = ReadConfig();
        var dev = devDist != null ? Path.GetFullPath(devDist) : clearDevDist ? null : config.DevDist;
        if (dev != null && !File.Exists(Path.Combine(dev, "main.js"))) throw new FileNotFoundException($"No main.js in {dev}. Run `npm run build` first.");

        Directory.CreateDirectory(DataDir);
        ExtractDist();
        CopySelf();
        // Electron loads app.asar before resources\app, so Medal's asar moves out of the way.
        // Its .unpacked folder (native modules) is found by name and moves with it.
        MoveAsar("app.asar", "_app.asar");
        WriteLoader(Path.Combine(dev ?? InstalledDist, "main.js"));
        WriteConfig(config with { Installed = true, DevDist = dev });

        Log(dev == null ? "MedalMod installed." : $"MedalMod installed (development build from {dev}).");
    }

    public static void Uninstall(bool deleteData)
    {
        if (Directory.Exists(Loader)) Directory.Delete(Loader, true);
        if (File.Exists(Res("_app.asar"))) MoveAsar("_app.asar", "app.asar");

        if (deleteData)
        {
            TryDelete(DataDir);
            Log("MedalMod removed, including your settings, plugins and themes.");
        }
        else
        {
            WriteConfig(ReadConfig() with { Installed = false });
            TryDelete(InstalledDist);
            Log("MedalMod removed. Your settings, plugins and themes are kept.");
        }
    }

    static void ExtractDist()
    {
        Directory.CreateDirectory(InstalledDist);
        var asm = Assembly.GetExecutingAssembly();
        foreach (var name in DistFiles)
        {
            using var src = asm.GetManifestResourceStream($"dist/{name}") ?? throw new InvalidOperationException($"dist/{name} is missing from the patcher build.");
            using var dst = File.Create(Path.Combine(InstalledDist, name));
            src.CopyTo(dst);
        }
    }

    static void CopySelf()
    {
        var self = Environment.ProcessPath;
        if (self == null || string.Equals(Path.GetFullPath(self), InstalledExe, StringComparison.OrdinalIgnoreCase)) return;
        try { File.Copy(self, InstalledExe, true); }
        catch (IOException e) { Log($"Could not update {InstalledExe} ({e.Message}); updates will use the old patcher."); }
    }

    static void MoveAsar(string from, string to)
    {
        foreach (var suffix in new[] { "", ".unpacked" })
        {
            var src = Res(from + suffix);
            var dst = Res(to + suffix);
            if (!File.Exists(src) && !Directory.Exists(src)) continue;
            // a leftover from before a Medal update; the file we are moving is the current one
            TryDelete(dst);
            if (Directory.Exists(src)) Directory.Move(src, dst); else File.Move(src, dst);
        }
    }

    static void WriteLoader(string mainJs)
    {
        Directory.CreateDirectory(Loader);
        var utf8 = new UTF8Encoding(false); // Electron's package.json reader does not accept a BOM
        // "name" must stay "Medal": Electron derives the userData folder from it at startup
        File.WriteAllText(Path.Combine(Loader, "package.json"), "{\"name\":\"Medal\",\"main\":\"index.js\"}", utf8);
        File.WriteAllText(Path.Combine(Loader, "index.js"), LoaderJs.Replace("__DIST__", JsonSerializer.Serialize(mainJs.Replace('\\', '/'))), utf8);
    }

    // Never let a MedalMod problem stop Medal from starting: retry briefly, then start Medal without MedalMod.
    // Node reports any failure to stat a file (e.g. a virus scanner holding it) as "Cannot find module".
    const string LoaderJs = """
        // MedalMod loader, written by MedalModPatcher
        const path = require("path");
        const dist = __DIST__;
        for (let attempt = 1; ; attempt++) {
            try {
                require(dist);
                break;
            } catch (e) {
                if (global.__medalModStartedMedal) throw e; // Medal's own error, not ours to hide
                if (e.code === "MODULE_NOT_FOUND" && String(e.message).includes(dist) && attempt < 10) {
                    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300);
                    continue;
                }
                console.error("[MedalMod] Could not load MedalMod, starting Medal without it. Open MedalModPatcher and click Repair.", e);
                const { app } = require("electron");
                const asar = path.join(__dirname, "..", "_app.asar");
                const pkg = require(path.join(asar, "package.json"));
                require.main.filename = path.join(asar, pkg.main);
                app.setAppPath(asar);
                app.setVersion?.(pkg.version);
                require(require.main.filename);
                break;
            }
        }

        """;

    static void TryDelete(string path)
    {
        try
        {
            if (Directory.Exists(path)) Directory.Delete(path, true);
            else if (File.Exists(path)) File.Delete(path);
        }
        catch (Exception e) { Log($"Could not delete {path}: {e.Message}"); }
    }

    /// <summary>Medal's own processes, including its Velopack Update.exe (other apps ship an Update.exe too)</summary>
    public static List<Process> MedalProcesses() =>
        Process.GetProcessesByName("Medal").Concat(Process.GetProcessesByName("Update")).Where(p =>
        {
            try { return p.MainModule?.FileName.StartsWith(MedalDir, StringComparison.OrdinalIgnoreCase) ?? false; }
            catch { return p.ProcessName == "Medal"; }
        }).ToList();

    public static void CloseMedal()
    {
        foreach (var p in MedalProcesses())
        {
            try { p.Kill(true); p.WaitForExit(10_000); } catch { /* already gone */ }
        }
    }

    /// <summary>Waits for Velopack to finish replacing Medal's files after an update.</summary>
    public static void WaitForUpdate(TimeSpan timeout)
    {
        Log("Waiting for Medal's update to finish...");
        var end = DateTime.Now + timeout;
        DateTime? quietSince = null;
        while (DateTime.Now < end)
        {
            if (MedalProcesses().Count > 0) quietSince = null;
            // a fresh app.asar means the update replaced Medal's files
            else if (File.Exists(Res("app.asar"))) return;
            // nothing running and nothing replaced: the update failed or was skipped; repairing is still safe
            else if (DateTime.Now - (quietSince ??= DateTime.Now) > TimeSpan.FromSeconds(20)) return;
            Thread.Sleep(1000);
        }
        throw new TimeoutException("Medal's update did not finish in time.");
    }

    public static void LaunchMedal(IEnumerable<string> args)
    {
        var stub = Path.Combine(MedalDir, "Medal.exe");
        var psi = new ProcessStartInfo(File.Exists(stub) ? stub : Path.Combine(MedalDir, "current", "Medal.exe")) { UseShellExecute = false };
        foreach (var a in args) psi.ArgumentList.Add(a);
        Process.Start(psi);
    }
}
