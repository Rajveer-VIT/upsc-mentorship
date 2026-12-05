using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using UpscMentorship.Domain.Entities;

namespace UpscMentorship.Infrastructure.Persistence;

/// <summary>
/// Seeds the UPSC with Eshwar digital catalogue from Data/books-catalog.json on every start.
/// New slugs are added. An existing book or bundle is refreshed only when its catalog entry has changed
/// (a hash of the entry is kept in the unused Stock column), so edits made in Admin survive restarts
/// until that book's catalog entry is changed again.
/// Also hides the old placeholder (non-PDF) books.
/// </summary>
public static class BookSeed
{
    private const string BundleCopy = "Most aspirants buy five books for one subject and still feel something is missing. A UPSC with Eshwar bundle gives you one notes book and one PYQ book per subject, written in the same style and the same chapter order, so you always know where to look.";

    private sealed class Item
    {
        public string Slug { get; set; } = ""; public string? Folder { get; set; } public string? Subject { get; set; }
        public string? Exam { get; set; } public string? Type { get; set; } public string Title { get; set; } = "";
        public string? Badge { get; set; } public decimal Price { get; set; } public decimal Mrp { get; set; }
        public int Pages { get; set; } public int Sample { get; set; } public string? Promise { get; set; } public string? Desc { get; set; }
        public List<string>? Get { get; set; } public List<string>? Incl { get; set; } public string? Seo { get; set; } public string? Meta { get; set; }
        public string? Same { get; set; } public List<string>? Items { get; set; } public bool Featured { get; set; }
    }
    private sealed class Catalog { public List<Item> Books { get; set; } = new(); public List<Item> Bundles { get; set; } = new(); }

    /// <summary>Positive, non-zero hash of the catalog entry (and what it inherits), stored in Book.Stock.</summary>
    private static int Hash(params object?[] parts)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(parts)));
        return (BitConverter.ToInt32(bytes, 0) & 0x7FFFFFFF) | 1;
    }

    public static async Task SeedAsync(AppDbContext db, string catalogPath)
    {
        if (!File.Exists(catalogPath)) return;
        var cat = JsonSerializer.Deserialize<Catalog>(await File.ReadAllTextAsync(catalogPath),
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true, ReadCommentHandling = JsonCommentHandling.Skip })!;

        // Hide old placeholder books (physical, no PDF) — orders that reference them still work.
        await db.Books.Where(b => b.Kind == "Book" && b.FileFolder == null && b.IsActive)
            .ExecuteUpdateAsync(s => s.SetProperty(b => b.IsActive, false));

        var rows = await db.Books.IgnoreQueryFilters().ToDictionaryAsync(b => b.Slug);
        var bySlug = cat.Books.ToDictionary(b => b.Slug);
        int order = 0;

        // Returns the row to fill, or null when the row is already up to date with this catalog entry.
        // Sort order always follows the catalog.
        Book? Row(string slug, string kind, int hash, int sort)
        {
            if (rows.TryGetValue(slug, out var b)) { b.SortOrder = sort; return b.Stock == hash ? null : b; }
            b = new Book { Kind = kind, Slug = slug, Author = "UPSC with Eshwar", Publisher = "UPSC with Eshwar", SortOrder = sort };
            db.Books.Add(b);
            return b;
        }

        foreach (var x in cat.Books)
        {
            order++;
            var src = x.Same is not null && bySlug.TryGetValue(x.Same, out var s) ? s : x;
            var hash = Hash(x, src);
            if (Row(x.Slug, "Book", hash, order) is not { } b) continue;

            var key = x.Folder![3..];
            // A Book B that points at its Book A ("same") gets its own description and meta, never Book A's.
            var pairDesc = x.Same is null ? null :
                $"{x.Promise}\n\nThis is Book B of the pair. It follows the same chapter order as \"{src.Title}\", so you can study a chapter there and then test yourself on the same chapter here.";
            b.Title = x.Title; b.Category = x.Subject; b.Exam = x.Exam; b.BookType = x.Type; b.Badge = x.Badge;
            b.Promise = x.Promise ?? src.Promise;
            b.Description = x.Desc ?? (x.Promise is not null ? pairDesc : null) ?? src.Desc;
            b.Features = string.Join('\n', x.Get ?? src.Get ?? new()); b.Includes = string.Join('\n', x.Incl ?? src.Incl ?? new());
            b.Price = x.Price; b.Mrp = x.Mrp; b.Pages = x.Pages; b.SamplePages = x.Sample;
            b.FileFolder = x.Folder; b.ImageUrl = $"/books/{x.Folder}/1_cover_{key}.jpg";
            b.SeoTitle = x.Seo ?? src.Seo;
            b.MetaDescription = x.Meta ?? (x.Same is not null && x.Promise is not null ? $"{x.Title}: {x.Promise} Instant PDF.".Truncate(300) : src.Meta);
            b.Stock = hash;
        }

        foreach (var x in cat.Bundles)
        {
            order++;
            var items = x.Items!.SelectMany(i => i switch
            {
                "@All" => cat.Books.Select(b => b.Slug),
                "@Prelims" => cat.Books.Where(b => b.Exam == "Prelims").Select(b => b.Slug),
                _ => new[] { i }
            }).Distinct().ToList();
            var books = items.Select(i => bySlug[i]).ToList();
            var bundleHash = Hash(x, books.Select(b => new { b.Title, b.Price, b.Mrp, b.Pages, b.Folder }));
            if (Row(x.Slug, "Bundle", bundleHash, order) is not { } b) continue;

            b.Title = x.Title; b.Category = "Bundles"; b.BookType = x.Featured ? "Bundle" : "Combo"; b.Badge = $"{books.Count} books";
            b.Promise = x.Promise ?? $"Notes + PYQs together. Save ₹{books.Sum(b => b.Price) - x.Price:N0} over buying separately.";
            b.Description = BundleCopy; b.Features = string.Join('\n', books.Select(b => b.Title));
            b.Price = x.Price; b.Mrp = books.Sum(b => b.Mrp); b.Pages = books.Sum(b => b.Pages);
            b.BundleSlugs = string.Join(',', items); b.ImageUrl = $"/books/{books[0].Folder}/1_cover_{books[0].Folder![3..]}.jpg";
            b.SeoTitle = $"{x.Title} | UPSC with Eshwar"; b.MetaDescription = $"{x.Title}: {string.Join(", ", books.Select(b => b.Title))}".Truncate(400);
            b.Stock = bundleHash;
        }

        await db.SaveChangesAsync();
    }

    private static string Truncate(this string s, int n) => s.Length <= n ? s : s[..n];
}
