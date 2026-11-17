using System.Runtime.InteropServices;

namespace MedalModPatcher;

static class Program
{
    [DllImport("kernel32.dll")]
    static extern bool AttachConsole(int pid);

    const string Usage = """
        MedalModPatcher [--install | --repair | --uninstall] [options]
          --install          install MedalMod (uses the build inside this exe)
          --repair           reinstall, keeping a --dev-dist setting
          --uninstall        remove MedalMod
          --delete-data      with --uninstall: also delete settings, plugins and themes
          --dev-dist <dir>   load MedalMod from a development build folder
          --wait             wait for a Medal update to finish first (used by MedalMod itself)
          --launch [args]    start Medal afterwards; everything after it is passed to Medal
        Without arguments the patcher window opens.
        """;

    [STAThread]
    static int Main(string[] args)
    {
        if (args.Length == 0)
        {
            ApplicationConfiguration.Initialize();
            Application.Run(new MainForm());
            return 0;
        }

        AttachConsole(-1); // print to the terminal that started us, if any
        var logFile = Path.Combine(Installer.DataDir, "patcher.log");
        Installer.Log = msg =>
        {
            Console.WriteLine(msg);
            try { Directory.CreateDirectory(Installer.DataDir); File.AppendAllText(logFile, $"[{DateTime.Now:s}] {msg}{Environment.NewLine}"); } catch { }
        };

        var launchAt = Array.IndexOf(args, "--launch");
        var options = launchAt >= 0 ? args[..launchAt] : args;
        string? Value(string flag) { var i = Array.IndexOf(options, flag); return i >= 0 && i + 1 < options.Length ? options[i + 1] : null; }

        try
        {
            if (options.Contains("--wait")) Installer.WaitForUpdate(TimeSpan.FromMinutes(10));
            else if (Installer.MedalProcesses().Count > 0) throw new InvalidOperationException("Medal is running. Quit it first (tray icon > Quit).");

            if (options.Contains("--install")) Installer.Install(Value("--dev-dist"), clearDevDist: Value("--dev-dist") == null);
            else if (options.Contains("--repair")) Installer.Install(Value("--dev-dist"));
            else if (options.Contains("--uninstall")) Installer.Uninstall(options.Contains("--delete-data"));
            else { Console.WriteLine(Usage); return 2; }
            return 0;
        }
        catch (Exception e)
        {
            Installer.Log($"Error: {e.Message}");
            return 1;
        }
        finally
        {
            // start Medal even if repairing failed, so an update never leaves the user without Medal
            if (launchAt >= 0) Installer.LaunchMedal(args[(launchAt + 1)..]);
        }
    }
}
