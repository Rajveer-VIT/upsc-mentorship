namespace UpscMentorship.Api.Services;

/// <summary>A percentage coupon for the book store. Valid from Start (inclusive) to End (exclusive).</summary>
public sealed record Coupon(string Code, string Label, int Percent, DateTimeOffset Start, DateTimeOffset End)
{
    /// <summary>Discount in whole rupees, rounded up in the buyer's favour. The website uses the same rule.</summary>
    public decimal DiscountOn(decimal subtotal) => Math.Min(subtotal, Math.Ceiling(subtotal * Percent / 100m));
}

/// <summary>Book store offers. Dates are Indian time. To run a new offer, add a line here and deploy the API.</summary>
public static class Coupons
{
    private static readonly TimeSpan Ist = new(5, 30, 0);

    private static readonly Coupon[] All =
    {
        // 1 to 7 January 2027, until midnight at the end of the 7th.
        new("NEWYEAR27", "Happy New Year 2027", 25, new(2027, 1, 1, 0, 0, 0, Ist), new(2027, 1, 8, 0, 0, 0, Ist)),
    };

    public static Coupon? Active(DateTimeOffset now) => All.FirstOrDefault(c => now >= c.Start && now < c.End);

    public static Coupon? Find(string? code, DateTimeOffset now) =>
        All.FirstOrDefault(c => now >= c.Start && now < c.End && string.Equals(c.Code, code?.Trim(), StringComparison.OrdinalIgnoreCase));
}
