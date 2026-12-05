using UpscMentorship.Domain.Common;

namespace UpscMentorship.Domain.Entities;

/// <summary>A digital (PDF) book or a bundle of books sold in the store.</summary>
public class Book : BaseEntity
{
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Author { get; set; } = string.Empty;
    public string? Publisher { get; set; }
    public string? Category { get; set; }        // subject, e.g. "Polity"
    public string? Description { get; set; }
    public string ImageUrl { get; set; } = string.Empty;
    public decimal Price { get; set; }   // selling price (INR)
    public decimal Mrp { get; set; }     // list price (INR)
    public int Stock { get; set; }       // unused for digital books (kept for old data)
    public bool IsActive { get; set; } = true;

    // ── Digital book fields ──
    public string Kind { get; set; } = "Book";   // "Book" | "Bundle"
    public string? BookType { get; set; }        // "Book A · Notes", "Book B · PYQs & Model Answers"
    public string? Exam { get; set; }            // "Prelims" | "Mains" | null
    public string? Badge { get; set; }
    public string? Promise { get; set; }         // one-line promise
    public string? Features { get; set; }        // "What you get", one per line
    public string? Includes { get; set; }        // "This includes", one per line
    public int Pages { get; set; }
    public int SamplePages { get; set; }
    public string? FileFolder { get; set; }      // package folder, e.g. "01_Polity_Prelims_BookA_Notes"
    public string? BundleSlugs { get; set; }     // bundles only: comma-separated slugs of included books
    public string? SeoTitle { get; set; }
    public string? MetaDescription { get; set; }
    public int SortOrder { get; set; }

    /// <summary>"01_Polity_Prelims_BookA_Notes" → "Polity_Prelims_BookA_Notes" (used in every file name).</summary>
    public string? FileKey => FileFolder is { Length: > 3 } f && f[2] == '_' ? f[3..] : FileFolder;
}

/// <summary>Someone who downloaded a free sample (name + email + phone, with consent).</summary>
public class SampleLead : BaseEntity
{
    public Guid BookId { get; set; }
    public string BookTitle { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public bool Consent { get; set; }
}
