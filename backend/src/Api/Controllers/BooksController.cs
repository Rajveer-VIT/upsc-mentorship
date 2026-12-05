using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using UpscMentorship.Domain.Entities;
using UpscMentorship.Infrastructure.Persistence;
using UpscMentorship.Shared.Responses;

namespace UpscMentorship.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class BooksController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly UpscMentorship.Api.Services.BookFileService _files;
    private readonly UpscMentorship.Application.Interfaces.IEmailService _email;
    private readonly ILogger<BooksController> _log;
    public BooksController(AppDbContext db, UpscMentorship.Api.Services.BookFileService files,
        UpscMentorship.Application.Interfaces.IEmailService email, ILogger<BooksController> log)
    { _db = db; _files = files; _email = email; _log = log; }

    public record BookRequest(string Title, string Author, string? Publisher, string? Category, string? Description,
        string ImageUrl, decimal Price, decimal Mrp, int Stock, bool IsActive = true,
        string? Kind = null, string? BookType = null, string? Exam = null, string? Badge = null, string? Promise = null,
        string? Features = null, string? Includes = null, int Pages = 0, int SamplePages = 0, string? FileFolder = null,
        string? BundleSlugs = null, string? SeoTitle = null, string? MetaDescription = null, int SortOrder = 0);

    public record SampleRequest(string Name, string Email, string Phone, bool Consent);

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] string? q, [FromQuery] string? category, [FromQuery] bool all, CancellationToken ct)
    {
        var query = _db.Books.AsNoTracking();
        if (!(all && User.IsInRole("Admin"))) query = query.Where(b => b.IsActive);
        if (!string.IsNullOrWhiteSpace(category)) query = query.Where(b => b.Category == category);
        if (!string.IsNullOrWhiteSpace(q)) query = query.Where(b => b.Title.Contains(q) || b.Author.Contains(q));
        return Ok(ApiResponse<object>.Ok(await query.OrderBy(b => b.SortOrder).ThenByDescending(b => b.CreatedAt).ToListAsync(ct)));
    }

    /// <summary>Free sample: saves the lead (name, email, phone, consent) and returns the sample PDF. Sample files are never public URLs.</summary>
    [HttpPost("{slug}/sample")]
    public async Task<IActionResult> Sample(string slug, [FromBody] SampleRequest r, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(r.Name) || r.Name.Trim().Length < 2) return BadRequest(ApiResponse<object>.Failure("Enter your name."));
        if (!Regex.IsMatch(r.Email?.Trim() ?? "", @"^[^@\s]+@[^@\s]+\.[^@\s]+$")) return BadRequest(ApiResponse<object>.Failure("Enter a valid email."));
        if (!Regex.IsMatch(r.Phone?.Trim() ?? "", @"^[6-9]\d{9}$")) return BadRequest(ApiResponse<object>.Failure("Enter a valid 10-digit mobile number."));

        var book = await _db.Books.AsNoTracking().FirstOrDefaultAsync(b => b.Slug == slug && b.IsActive && b.Kind == "Book", ct);
        if (book is null) return NotFound(ApiResponse<object>.Failure("Book not found."));
        var path = _files.SamplePath(book);
        if (path is null) return NotFound(ApiResponse<object>.Failure("The free sample for this book will be available soon."));

        _db.SampleLeads.Add(new SampleLead { BookId = book.Id, BookTitle = book.Title, Name = r.Name.Trim(), Email = r.Email!.Trim(), Phone = r.Phone!.Trim(), Consent = r.Consent });
        await _db.SaveChangesAsync(ct);

        var (to, name, title, link) = (r.Email!.Trim(), r.Name.Trim(), book.Title, $"https://upscwitheshwar.com/books/{book.Slug}");
        _ = Task.Run(async () =>
        {
            try
            {
                await _email.SendHtmlAsync(to, name, $"Your free sample: {title}",
                    $"<div style='font-family:Arial,sans-serif'><p>Hi {System.Net.WebUtility.HtmlEncode(name)},</p><p>Thanks for downloading the free sample of <b>{System.Net.WebUtility.HtmlEncode(title)}</b>.</p><p>You can download it again any time from the book page: <a href='{link}'>{link}</a></p><p>— UPSC with Eshwar</p></div>");
            }
            catch (Exception ex) { _log.LogWarning(ex, "Sample email failed"); }
        });

        return PhysicalFile(path, "application/pdf", $"FREE_SAMPLE_{UpscMentorship.Api.Services.BookFileService.DownloadName(book)}");
    }

    [Authorize(Roles = "Admin")]
    [HttpGet("admin/leads")]
    public async Task<IActionResult> Leads(CancellationToken ct) =>
        Ok(ApiResponse<object>.Ok(await _db.SampleLeads.AsNoTracking().OrderByDescending(l => l.CreatedAt).Take(1000).ToListAsync(ct)));

    /// <summary>Which books have their FULL_BOOK / FREE_SAMPLE PDFs uploaded on the server.</summary>
    [Authorize(Roles = "Admin")]
    [HttpGet("admin/files")]
    public async Task<IActionResult> Files(CancellationToken ct)
    {
        var books = await _db.Books.AsNoTracking().Where(b => b.Kind == "Book" && b.FileFolder != null).OrderBy(b => b.SortOrder).ToListAsync(ct);
        return Ok(ApiResponse<object>.Ok(books.Select(b => new { b.Id, b.Title, b.FileFolder, full = _files.FullPath(b) != null, sample = _files.SamplePath(b) != null })));
    }

    [HttpGet("{idOrSlug}")]
    public async Task<IActionResult> Get(string idOrSlug, CancellationToken ct)
    {
        var book = Guid.TryParse(idOrSlug, out var id)
            ? await _db.Books.AsNoTracking().FirstOrDefaultAsync(b => b.Id == id, ct)
            : await _db.Books.AsNoTracking().FirstOrDefaultAsync(b => b.Slug == idOrSlug, ct);
        return book is null || (!book.IsActive && !User.IsInRole("Admin"))
            ? NotFound(ApiResponse<object>.Failure("Book not found."))
            : Ok(ApiResponse<object>.Ok(book));
    }

    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] BookRequest r, CancellationToken ct)
    {
        if (Validate(r) is { } err) return BadRequest(ApiResponse<object>.Failure(err));
        var book = Apply(new Book(), r);
        book.Slug = await UniqueSlug(r.Title, null, ct);
        _db.Books.Add(book);
        await _db.SaveChangesAsync(ct);
        return Ok(ApiResponse<object>.Ok(book, "Book created."));
    }

    [Authorize(Roles = "Admin")]
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] BookRequest r, CancellationToken ct)
    {
        if (Validate(r) is { } err) return BadRequest(ApiResponse<object>.Failure(err));
        var book = await _db.Books.FindAsync(new object[] { id }, ct);
        if (book is null) return NotFound(ApiResponse<object>.Failure("Book not found."));
        // The slug never changes: it is the book's public URL, the key bundles and the catalog seed use.
        Apply(book, r);
        await _db.SaveChangesAsync(ct);
        return Ok(ApiResponse<object>.Ok(book, "Book updated."));
    }

    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var book = await _db.Books.FindAsync(new object[] { id }, ct);
        if (book is null) return NotFound(ApiResponse<object>.Failure("Book not found."));
        _db.Books.Remove(book); // soft delete via AppDbContext
        await _db.SaveChangesAsync(ct);
        return Ok(ApiResponse<object>.Ok(new { id }, "Book deleted."));
    }

    private static string? Validate(BookRequest r) =>
        string.IsNullOrWhiteSpace(r.Title) ? "Title is required." :
        string.IsNullOrWhiteSpace(r.ImageUrl) ? "Cover image URL is required." :
        r.Price <= 0 ? "Price must be greater than 0." :
        r.Mrp < r.Price ? "MRP cannot be less than price." :
        r.FileFolder is { } f && (f.Contains("..") || f.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0) ? "Invalid file folder." : null;

    private static Book Apply(Book b, BookRequest r)
    {
        b.Title = r.Title.Trim(); b.Author = r.Author?.Trim() ?? ""; b.Publisher = r.Publisher; b.Category = r.Category;
        b.Description = r.Description; b.ImageUrl = r.ImageUrl.Trim(); b.Price = r.Price; b.Mrp = r.Mrp;
        b.Stock = r.Stock; b.IsActive = r.IsActive;
        b.Kind = r.Kind == "Bundle" ? "Bundle" : "Book"; b.BookType = r.BookType; b.Exam = r.Exam; b.Badge = r.Badge;
        b.Promise = r.Promise; b.Features = r.Features; b.Includes = r.Includes; b.Pages = r.Pages; b.SamplePages = r.SamplePages;
        b.FileFolder = string.IsNullOrWhiteSpace(r.FileFolder) ? null : r.FileFolder.Trim();
        b.BundleSlugs = r.BundleSlugs; b.SeoTitle = r.SeoTitle; b.MetaDescription = r.MetaDescription; b.SortOrder = r.SortOrder;
        return b;
    }

    private async Task<string> UniqueSlug(string title, Guid? excludeId, CancellationToken ct)
    {
        var baseSlug = Regex.Replace(title.ToLowerInvariant(), "[^a-z0-9]+", "-").Trim('-');
        if (baseSlug.Length > 280) baseSlug = baseSlug[..280];
        if (baseSlug.Length == 0) baseSlug = "book";
        var slug = baseSlug; var i = 2;
        while (await _db.Books.IgnoreQueryFilters().AnyAsync(b => b.Slug == slug && b.Id != excludeId, ct)) slug = $"{baseSlug}-{i++}";
        return slug;
    }
}
