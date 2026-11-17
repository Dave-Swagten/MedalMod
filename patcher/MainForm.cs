using System.Diagnostics;

namespace MedalModPatcher;

sealed class MainForm : Form
{
    static readonly Color Bg = Color.FromArgb(18, 18, 18);
    static readonly Color Card = Color.FromArgb(30, 30, 30);
    static readonly Color Muted = Color.FromArgb(160, 160, 160);
    static readonly Color Accent = Color.FromArgb(0xCF, 0xFF, 0x53); // Medal's brand green

    readonly Label status = new() { AutoSize = true, Font = new Font("Segoe UI Semibold", 11f) };
    readonly Label detail = new() { AutoSize = true, ForeColor = Muted, MaximumSize = new Size(470, 0) };
    readonly Label result = new() { AutoSize = true, ForeColor = Muted, MaximumSize = new Size(470, 0) };
    readonly Button install = MakeButton("Install", primary: true);
    readonly Button repair = MakeButton("Repair");
    readonly Button uninstall = MakeButton("Uninstall");
    readonly CheckBox deleteData = new() { Text = "Also delete my settings, plugins and themes when uninstalling", AutoSize = true, ForeColor = Muted };

    public MainForm()
    {
        Text = "MedalMod Patcher";
        ClientSize = new Size(520, 330);
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Bg;
        ForeColor = Color.White;
        Font = new Font("Segoe UI", 9.5f);
        try { Icon = Icon.ExtractAssociatedIcon(Path.Combine(Installer.MedalDir, "Medal.exe")); } catch { }

        var layout = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, WrapContents = false, Padding = new Padding(24) };
        var title = new Label { Text = "MedalMod", AutoSize = true, ForeColor = Accent, Font = new Font("Segoe UI Semibold", 22f) };
        var info = new Panel { BackColor = Card, Size = new Size(472, 74), Padding = new Padding(12), Margin = new Padding(0, 8, 0, 12) };
        var infoText = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, WrapContents = false };
        infoText.Controls.AddRange([status, detail]);
        info.Controls.Add(infoText);

        var buttons = new FlowLayoutPanel { AutoSize = true, Margin = new Padding(0) };
        buttons.Controls.AddRange([install, repair, uninstall]);

        var openFolder = new LinkLabel { Text = "Open MedalMod folder", AutoSize = true, LinkColor = Accent, ActiveLinkColor = Color.White, Margin = new Padding(0, 10, 0, 0) };
        openFolder.LinkClicked += (_, _) =>
        {
            Directory.CreateDirectory(Installer.DataDir);
            Process.Start(new ProcessStartInfo(Installer.DataDir) { UseShellExecute = true });
        };

        layout.Controls.AddRange([title, info, buttons, deleteData, openFolder, result]);
        Controls.Add(layout);

        install.Click += (_, _) => Run(() => Installer.Install(clearDevDist: true));
        repair.Click += (_, _) => Run(() => Installer.Install());
        uninstall.Click += (_, _) => Run(() => Installer.Uninstall(deleteData.Checked));
        Installer.Log = msg => BeginInvoke(() => result.Text = msg);

        RefreshStatus();
    }

    static Button MakeButton(string text, bool primary = false)
    {
        var b = new Button
        {
            Text = text,
            Size = new Size(120, 36),
            FlatStyle = FlatStyle.Flat,
            BackColor = primary ? Accent : Card,
            ForeColor = primary ? Color.Black : Color.White,
            Margin = new Padding(0, 0, 10, 8),
            Cursor = Cursors.Hand,
        };
        b.FlatAppearance.BorderColor = primary ? Accent : Color.FromArgb(60, 60, 60);
        return b;
    }

    void RefreshStatus()
    {
        var s = Installer.GetStatus();
        (status.Text, status.ForeColor) = s switch
        {
            Status.Installed => ("Installed", Accent),
            Status.NeedsRepair => ("Needs repair: Medal updated or was reinstalled", Color.Orange),
            Status.NotInstalled => ("Not installed", Color.White),
            _ => ("Medal not found", Color.IndianRed),
        };
        detail.Text = s == Status.MedalNotFound
            ? $"Install Medal first. Looked in {Installer.MedalDir}"
            : Installer.Resources + (Installer.DevDist is { } dev ? $"\nDevelopment build: {dev}" : "");
        install.Enabled = s is Status.NotInstalled or Status.NeedsRepair;
        repair.Enabled = s is Status.Installed or Status.NeedsRepair;
        uninstall.Enabled = s is Status.Installed or Status.NeedsRepair;
    }

    async void Run(Action action)
    {
        var wasRunning = Installer.MedalProcesses().Count > 0;
        if (wasRunning)
        {
            var answer = MessageBox.Show(this, "Medal is running and has to close first. Close Medal now?\n\nIt will start again when the patcher is done.",
                "MedalMod Patcher", MessageBoxButtons.OKCancel, MessageBoxIcon.Question);
            if (answer != DialogResult.OK) return;
        }

        UseWaitCursor = true;
        foreach (var b in new[] { install, repair, uninstall }) b.Enabled = false;
        try
        {
            await Task.Run(() =>
            {
                if (wasRunning) Installer.CloseMedal();
                action();
                if (wasRunning) Installer.LaunchMedal([]);
            });
        }
        catch (Exception e)
        {
            result.Text = "Error: " + e.Message;
            MessageBox.Show(this, e.Message, "MedalMod Patcher", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        finally
        {
            UseWaitCursor = false;
            RefreshStatus();
        }
    }
}
