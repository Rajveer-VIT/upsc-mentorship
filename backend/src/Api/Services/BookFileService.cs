using System.Collections.Concurrent;
using System.Security.Cryptography;
using PdfSharp.Drawing;
using PdfSharp.Fonts;
using PdfSharp.Pdf;
using PdfSharp.Pdf.IO;
using UpscMentorship.Domain.Entities;

namespace UpscMentorship.Api.Services;

/// <summary>
/// Locates the private book PDFs and produces a per-buyer copy: the buyer's mobile number (and name/order no.)
/// is stamped on every page, and the PDF is locked against copying text, editing and printing.
///
/// Files live OUTSIDE wwwroot (never publicly reachable):
///   {BookStorage:Path}/{folder}/UPSCwithEshwar_{key}_FULL_BOOK.pdf
///   {BookStorage:Path}/{folder}/UPSCwithEshwar_{key}_FREE_SAMPLE.pdf
/// Default BookStorage:Path = {app}/Storage/Books
/// </summary>
public class BookFileService
{
    private readonly string _root, _cache;
    private readonly string? _remoteBase, _remoteToken;
    private readonly bool _allowPrint;
    private static readonly HttpClient Remote = new() { Timeout = TimeSpan.FromMinutes(2) };
    private readonly ILogger<BookFileService> _log;
    private static readonly ConcurrentDictionary<string, SemaphoreSlim> Locks = new();

    public BookFileService(IConfiguration cfg, IWebHostEnvironment env, ILogger<BookFileService> log)
    {
        _log = log;
        _root = cfg["BookStorage:Path"] is { Length: > 0 } p ? p : Path.Combine(env.ContentRootPath, "Storage", "Books");
        _cache = cfg["BookStorage:CachePath"] is { Length: > 0 } c ? c : Path.Combine(Path.GetTempPath(), "upsc-watermarked");
        _allowPrint = cfg.GetValue("BookStorage:AllowPrint", false);
        _remoteBase = cfg["BookStorage:RemoteBaseUrl"] is { Length: > 0 } rb ? rb.TrimEnd('/') : null;
        _remoteToken = cfg["BookStorage:RemoteToken"] is { Length: > 0 } rt ? rt : null;
        Directory.CreateDirectory(_cache);
        WatermarkFont.EnsureRegistered();
    }

    /// <summary>True when the PDF is on this server or can be fetched from the private remote store.</summary>
    public bool HasFull(Book b) => Available(b, "FULL_BOOK");
    public bool HasSample(Book b) => Available(b, "FREE_SAMPLE");
    /// <summary>Local path of the PDF, downloading it from the private remote store first if needed.</summary>
    public Task<string?> FullAsync(Book b, CancellationToken ct) => EnsureLocalAsync(b, "FULL_BOOK", ct);
    public Task<string?> SampleAsync(Book b, CancellationToken ct) => EnsureLocalAsync(b, "FREE_SAMPLE", ct);

    private string? LocalPath(Book b, string suffix)
    {
        if (string.IsNullOrWhiteSpace(b.FileFolder) || b.FileFolder.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 || b.FileFolder.Contains("..")) return null;
        return Path.Combine(_root, b.FileFolder, FileName(b, suffix));
    }
    private static string FileName(Book b, string suffix) => $"UPSCwithEshwar_{b.FileKey}_{suffix}.pdf";
    private bool Available(Book b, string suffix) => LocalPath(b, suffix) is { } p && (File.Exists(p) || _remoteBase is not null);

    /// <summary>
    /// Optional private remote store, so hosts without a persistent disk (e.g. Render free) still serve the PDFs.
    /// BookStorage:RemoteBaseUrl  e.g. https://raw.githubusercontent.com/OWNER/PRIVATE-REPO/main  (files at {base}/{folder}/{file})
    /// BookStorage:RemoteToken    read-only token for that private repo (sent as a Bearer token).
    /// Each PDF is fetched on its first request and kept on local disk until the next restart.
    /// </summary>
    private async Task<string?> EnsureLocalAsync(Book b, string suffix, CancellationToken ct)
    {
        if (LocalPath(b, suffix) is not { } path) return null;
        if (File.Exists(path)) return path;
        if (_remoteBase is null) return null;

        var gate = Locks.GetOrAdd(path, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(ct);
        try
        {
            if (File.Exists(path)) return path;
            var url = $"{_remoteBase}/{Uri.EscapeDataString(b.FileFolder!)}/{Uri.EscapeDataString(FileName(b, suffix))}";
            using var req = new HttpRequestMessage(HttpMethod.Get, url);
            if (_remoteToken is not null) req.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", _remoteToken);
            using var res = await Remote.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, ct);
            if (!res.IsSuccessStatusCode)
            {
                _log.LogWarning("Remote PDF {File} not available: HTTP {Status}", FileName(b, suffix), (int)res.StatusCode);
                return null;
            }
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            var tmp = path + ".part";
            await using (var fs = File.Create(tmp)) await res.Content.CopyToAsync(fs, ct);
            File.Move(tmp, path, overwrite: true);
            _log.LogInformation("Fetched {File} from remote store ({Kb} KB)", FileName(b, suffix), new FileInfo(path).Length / 1024);
            return path;
        }
        finally { gate.Release(); }
    }

    public static string DownloadName(Book b) => $"UPSCwithEshwar_{b.FileKey ?? b.Slug}.pdf";

    /// <summary>Returns the path of the buyer's watermarked copy, creating (and caching) it on first request.</summary>
    public async Task<string?> GetWatermarkedAsync(Book book, Order order, string phone, string name, CancellationToken ct)
    {
        var src = await FullAsync(book, ct);
        if (src is null) return null;

        var srcStamp = File.GetLastWriteTimeUtc(src).Ticks;
        var outPath = Path.Combine(_cache, $"{order.Id:N}_{book.Id:N}_{srcStamp}.pdf");
        if (File.Exists(outPath)) return outPath;

        var gate = Locks.GetOrAdd(outPath, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(ct);
        try
        {
            if (File.Exists(outPath)) return outPath;
            var tmp = outPath + ".tmp";
            await Task.Run(() => Stamp(src, tmp, phone, name, order.OrderNumber), ct);
            File.Move(tmp, outPath, overwrite: true);
            return outPath;
        }
        finally { gate.Release(); }
    }

    private void Stamp(string src, string dest, string phone, string name, string orderNo)
    {
        var started = DateTime.UtcNow;
        using var doc = PdfReader.Open(src, PdfDocumentOpenMode.Modify);

        var big = new XFont(WatermarkFont.Family, 40, XFontStyleEx.Bold);
        var small = new XFont(WatermarkFont.Family, 7.5, XFontStyleEx.Regular);
        var diagBrush = new XSolidBrush(XColor.FromArgb(38, 120, 120, 120));   // light, readable through
        var footBrush = new XSolidBrush(XColor.FromArgb(150, 90, 90, 90));
        var diag = $"Licensed to {phone}";
        var foot = $"Licensed to {name} · Mobile {phone} · Order {orderNo} · Personal use only. Sharing, copying or reselling is illegal and traceable.";

        foreach (var page in doc.Pages)
        {
            using var g = XGraphics.FromPdfPage(page, XGraphicsPdfPageOptions.Append);
            double w = g.PageSize.Width, h = g.PageSize.Height;

            // Two diagonal stamps per page (harder to crop out than one).
            foreach (var y in new[] { h * 0.33, h * 0.70 })
            {
                var st = g.Save();
                g.TranslateTransform(w / 2, y);
                g.RotateTransform(-Math.Atan2(h, w) * 180 / Math.PI);
                g.DrawString(diag, big, diagBrush, new XPoint(0, 0), XStringFormats.Center);
                g.Restore(st);
            }
            g.DrawString(foot, small, footBrush, new XRect(0, h - 14, w, 10), XStringFormats.Center);
            g.DrawString($"{phone}", small, footBrush, new XRect(0, 4, w - 12, 10), XStringFormats.TopRight);
        }

        // Lock the PDF: opens without a password, but copy/edit/print are disabled in PDF readers.
        var sec = doc.SecuritySettings;
        sec.OwnerPassword = Convert.ToHexString(RandomNumberGenerator.GetBytes(16));
        sec.PermitExtractContent = false;
        sec.PermitModifyDocument = false;
        sec.PermitAssembleDocument = false;
        sec.PermitAnnotations = false;
        sec.PermitFormsFill = false;
        sec.PermitPrint = _allowPrint;
        sec.PermitFullQualityPrint = _allowPrint;

        doc.Info.Title = $"{doc.Info.Title} (licensed to {phone})".Trim();
        var pages = doc.PageCount; // read before Save: PDFsharp forbids touching a saved document
        doc.Save(dest);
        _log.LogInformation("Watermarked {File} for order {Order} ({Pages} pages, {Ms} ms)",
            Path.GetFileName(src), orderNo, pages, (int)(DateTime.UtcNow - started).TotalMilliseconds);
    }

    /// <summary>PDFsharp needs an explicit font on Linux. Uses Fonts/*.ttf next to the app, else a system font.</summary>
    private sealed class WatermarkFont : IFontResolver
    {
        public const string Family = "UpscWatermark";
        private static readonly object Gate = new();
        private static bool _done;
        private readonly byte[] _bytes;
        private WatermarkFont(byte[] bytes) => _bytes = bytes;

        public static void EnsureRegistered()
        {
            lock (Gate)
            {
                if (_done) return;
                var appFonts = Path.Combine(AppContext.BaseDirectory, "Fonts");
                var candidates = (Directory.Exists(appFonts) ? Directory.GetFiles(appFonts, "*.ttf") : Array.Empty<string>())
                    .Concat(new[]
                    {
                        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
                        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
                        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
                        @"C:\Windows\Fonts\arialbd.ttf", @"C:\Windows\Fonts\arial.ttf",
                        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
                    });
                var file = candidates.FirstOrDefault(File.Exists)
                    ?? throw new InvalidOperationException("No TTF font found for PDF watermarking. Put any .ttf in the API's Fonts folder or install fonts-dejavu-core.");
                GlobalFontSettings.FontResolver = new WatermarkFont(File.ReadAllBytes(file));
                _done = true;
            }
        }

        public FontResolverInfo? ResolveTypeface(string familyName, bool isBold, bool isItalic) => new(Family);
        public byte[]? GetFont(string faceName) => _bytes;
    }
}
