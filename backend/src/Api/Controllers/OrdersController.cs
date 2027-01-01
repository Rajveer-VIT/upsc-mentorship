using System.Net;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using UpscMentorship.Application.Interfaces;
using UpscMentorship.Domain.Entities;
using UpscMentorship.Infrastructure.Persistence;
using UpscMentorship.Shared.Responses;

namespace UpscMentorship.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class OrdersController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IRazorpayService _razorpay;
    private readonly IEmailService _email;
    private readonly ILogger<OrdersController> _log;
    private readonly UpscMentorship.Api.Services.BookFileService _files;

    public OrdersController(AppDbContext db, IRazorpayService razorpay, IEmailService email, ILogger<OrdersController> log,
        UpscMentorship.Api.Services.BookFileService files)
    { _db = db; _razorpay = razorpay; _email = email; _log = log; _files = files; }

    public record CartItem(Guid BookId, int Quantity);
    /// <summary>Digital books: only name + mobile are needed. The mobile number is printed on every page of the PDF.</summary>
    public record Address(string Name, string Phone, string? Line1 = null, string? Line2 = null, string? City = null, string? State = null, string? Pincode = null);
    public record CreateOrderRequest(List<CartItem> Items, Address Address, string? CouponCode = null);
    public record VerifyRequest(string RazorpayOrderId, string RazorpayPaymentId, string RazorpaySignature);
    public record StatusRequest(
        [property: System.Text.Json.Serialization.JsonConverter(typeof(System.Text.Json.Serialization.JsonStringEnumConverter))] OrderStatus Status,
        string? Courier = null, string? TrackingNumber = null, string? Reason = null);

    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    // ───────────── Customer ─────────────

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateOrderRequest r, CancellationToken ct)
    {
        var a = r.Address;
        if (r.Items is not { Count: > 0 }) return BadRequest(ApiResponse<object>.Failure("Your cart is empty."));
        if (a is null || string.IsNullOrWhiteSpace(a.Name) || a.Name.Trim().Length < 3)
            return BadRequest(ApiResponse<object>.Failure("Please enter your full name."));
        if (!System.Text.RegularExpressions.Regex.IsMatch(a.Phone?.Trim() ?? "", @"^[6-9]\d{9}$")) return BadRequest(ApiResponse<object>.Failure("Enter a valid 10-digit mobile number."));
        if (!_razorpay.IsConfigured) return StatusCode(500, ApiResponse<object>.Failure("Payment gateway is not configured."));

        // The code is checked here at order time, so an expired or made-up code can never lower the price.
        var coupon = UpscMentorship.Api.Services.Coupons.Find(r.CouponCode, DateTimeOffset.UtcNow);
        if (coupon is null && !string.IsNullOrWhiteSpace(r.CouponCode))
            return BadRequest(ApiResponse<object>.Failure("This coupon code is not valid or has expired. Please remove it and try again."));

        var ids = r.Items.Select(i => i.BookId).Distinct().ToList();
        var books = await _db.Books.Where(b => ids.Contains(b.Id) && b.IsActive && (b.FileFolder != null || b.Kind == "Bundle")).ToListAsync(ct);
        if (books.Count != ids.Count) return BadRequest(ApiResponse<object>.Failure("Some books in your cart are no longer available."));

        // Digital PDFs: one licence per book, no shipping. Prices always come from the DB, never from the client.
        var order = new Order
        {
            UserId = UserId,
            OrderNumber = $"BK{DateTime.UtcNow:yyMMdd}{Random.Shared.Next(100000, 999999)}",
            ShipName = a.Name.Trim(), ShipPhone = a.Phone!.Trim(), ShipLine1 = "Digital delivery (PDF)", ShipLine2 = null,
            ShipCity = a.City?.Trim() ?? "", ShipState = a.State?.Trim() ?? "", ShipPincode = a.Pincode?.Trim() ?? "",
            Items = books.Select(b => new OrderItem { BookId = b.Id, Title = b.Title, UnitPrice = b.Price, Quantity = 1 }).ToList()
        };
        order.Subtotal = order.Items.Sum(i => i.UnitPrice);
        order.ShippingFee = 0;
        order.Total = order.Subtotal - (coupon?.DiscountOn(order.Subtotal) ?? 0); // discount = Subtotal + ShippingFee - Total

        try { order.RazorpayOrderId = await _razorpay.CreateOrderAsync(order.Total, order.OrderNumber, ct); }
        catch (Exception ex)
        {
            _log.LogError(ex, "Book order creation failed");
            return StatusCode(502, ApiResponse<object>.Failure("Could not reach the payment gateway. Please try again."));
        }

        _db.Orders.Add(order);
        await _db.SaveChangesAsync(ct);

        var user = await _db.Users.AsNoTracking().FirstAsync(u => u.Id == order.UserId, ct);
        return Ok(ApiResponse<object>.Ok(new
        {
            orderId = order.Id, order.OrderNumber, razorpayOrderId = order.RazorpayOrderId,
            amount = (long)(order.Total * 100), currency = "INR", keyId = _razorpay.KeyId,
            userName = order.ShipName, userEmail = user.Email, userPhone = order.ShipPhone
        }));
    }

    [HttpPost("verify")]
    public async Task<IActionResult> Verify([FromBody] VerifyRequest r, CancellationToken ct)
    {
        var order = await _db.Orders.Include(o => o.Items).Include(o => o.User)
            .FirstOrDefaultAsync(o => o.RazorpayOrderId == r.RazorpayOrderId && o.UserId == UserId, ct);
        if (order is null) return NotFound(ApiResponse<object>.Failure("Order not found."));
        if (order.Status != OrderStatus.PendingPayment && order.Status != OrderStatus.PaymentFailed)
            return Ok(ApiResponse<object>.Ok(new { order.Id, order.OrderNumber }, "Order already confirmed."));

        if (!_razorpay.VerifySignature(r.RazorpayOrderId, r.RazorpayPaymentId, r.RazorpaySignature))
        {
            order.Status = OrderStatus.PaymentFailed;
            await _db.SaveChangesAsync(ct);
            return BadRequest(ApiResponse<object>.Failure("Payment verification failed."));
        }

        await ConfirmPaidAsync(order, r.RazorpayPaymentId, ct);
        return Ok(ApiResponse<object>.Ok(new { order.Id, order.OrderNumber }, "Payment successful. Your books are ready to download!"));
    }

    /// <summary>
    /// Razorpay webhook (events: order.paid, payment.captured). Confirms orders whose buyer paid but never
    /// returned to the site (closed the tab, lost network), so nobody is charged without getting their books.
    /// Set RazorpaySettings:WebhookSecret and add https://&lt;api&gt;/api/orders/razorpay-webhook in the Razorpay dashboard.
    /// </summary>
    [AllowAnonymous]
    [HttpPost("razorpay-webhook")]
    public async Task<IActionResult> RazorpayWebhook([FromServices] IConfiguration cfg, CancellationToken ct)
    {
        var secret = cfg["RazorpaySettings:WebhookSecret"];
        if (string.IsNullOrEmpty(secret)) return NotFound();

        using var reader = new StreamReader(Request.Body, Encoding.UTF8);
        var body = await reader.ReadToEndAsync(ct);
        var given = Request.Headers["X-Razorpay-Signature"].ToString();
        using (var hmac = new System.Security.Cryptography.HMACSHA256(Encoding.UTF8.GetBytes(secret)))
        {
            var expected = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(body))).ToLowerInvariant();
            if (!System.Security.Cryptography.CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(expected), Encoding.UTF8.GetBytes(given.ToLowerInvariant())))
                return Unauthorized();
        }

        using var doc = System.Text.Json.JsonDocument.Parse(body);
        var root = doc.RootElement;
        var evt = root.TryGetProperty("event", out var e) ? e.GetString() : null;
        if (evt is not ("order.paid" or "payment.captured")) return Ok();
        if (!root.TryGetProperty("payload", out var p) || !p.TryGetProperty("payment", out var pay) || !pay.TryGetProperty("entity", out var ent)) return Ok();
        var rzpOrderId = ent.TryGetProperty("order_id", out var oid) ? oid.GetString() : null;
        var paymentId = ent.TryGetProperty("id", out var pid) ? pid.GetString() : null;
        if (rzpOrderId is null || paymentId is null) return Ok();

        var order = await _db.Orders.Include(o => o.Items).Include(o => o.User).FirstOrDefaultAsync(o => o.RazorpayOrderId == rzpOrderId, ct);
        if (order is { Status: OrderStatus.PendingPayment or OrderStatus.PaymentFailed })
        {
            await ConfirmPaidAsync(order, paymentId, ct);
            _log.LogInformation("Order {Order} confirmed by Razorpay webhook", order.OrderNumber);
        }
        return Ok(); // Not a book order (e.g. a mentorship plan) or already confirmed.
    }

    /// <summary>Marks the order paid (PDFs downloadable at once) and emails the buyer the full invoice.</summary>
    private async Task ConfirmPaidAsync(Order order, string paymentId, CancellationToken ct)
    {
        order.Status = OrderStatus.Delivered;
        order.RazorpayPaymentId = paymentId;
        order.PaidAt = order.DeliveredAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        SendEmail(order, $"Your books are ready + invoice — order {order.OrderNumber}",
            Invoice.Build(order, isInvoice: true, forEmail: true,
                note: $"Thank you for your purchase! Your PDF books are ready. Log in at <a href='https://upscwitheshwar.com/dashboard/orders'>upscwitheshwar.com → My Orders</a> to download them any time. Each copy is licensed to you and carries your mobile number on every page. Your invoice is below."));
    }

    /// <summary>Books the buyer can download for this order (bundles expanded into their books).</summary>
    [HttpGet("{id:guid}/downloads")]
    public async Task<IActionResult> Downloads(Guid id, CancellationToken ct)
    {
        var order = await _db.Orders.AsNoTracking().Include(o => o.Items).ThenInclude(i => i.Book).FirstOrDefaultAsync(o => o.Id == id && o.UserId == UserId, ct);
        if (order is null) return NotFound(ApiResponse<object>.Failure("Order not found."));
        if (order.Status is not (OrderStatus.Paid or OrderStatus.Shipped or OrderStatus.Delivered)) return Ok(ApiResponse<object>.Ok(Array.Empty<object>()));
        var books = await OrderBooks(order, ct);
        return Ok(ApiResponse<object>.Ok(books.Select(b => new { bookId = b.Id, b.Title, b.BookType, b.ImageUrl, b.Pages, ready = _files.HasFull(b) })));
    }

    /// <summary>Streams the buyer's personal copy: mobile number watermarked on every page, copy/print locked.</summary>
    [HttpGet("{id:guid}/download/{bookId:guid}")]
    public async Task<IActionResult> Download(Guid id, Guid bookId, CancellationToken ct)
    {
        var order = await _db.Orders.AsNoTracking().Include(o => o.Items).ThenInclude(i => i.Book).Include(o => o.User)
            .FirstOrDefaultAsync(o => o.Id == id && o.UserId == UserId, ct);
        if (order is null) return NotFound(ApiResponse<object>.Failure("Order not found."));
        if (order.Status is not (OrderStatus.Paid or OrderStatus.Shipped or OrderStatus.Delivered))
            return BadRequest(ApiResponse<object>.Failure("Download is available once payment is confirmed."));

        var book = (await OrderBooks(order, ct)).FirstOrDefault(b => b.Id == bookId);
        if (book is null) return NotFound(ApiResponse<object>.Failure("This book is not part of the order."));

        try
        {
            var path = await _files.GetWatermarkedAsync(book, order, order.ShipPhone, order.ShipName, ct);
            if (path is null) return NotFound(ApiResponse<object>.Failure("This book is being uploaded. Please try again in a little while or contact us on WhatsApp."));
            _log.LogInformation("Order {Order}: {User} downloaded {Book}", order.OrderNumber, order.UserId, book.Slug);
            return PhysicalFile(path, "application/pdf", UpscMentorship.Api.Services.BookFileService.DownloadName(book));
        }
        catch (Exception ex)
        {
            _log.LogError(ex, "Watermarking failed for {Book} / {Order}", book.Slug, order.OrderNumber);
            return StatusCode(500, ApiResponse<object>.Failure("Could not prepare your PDF. Please try again in a minute."));
        }
    }

    /// <summary>All digital books an order gives access to, with bundles expanded.</summary>
    private async Task<List<Book>> OrderBooks(Order order, CancellationToken ct)
    {
        var direct = order.Items.Select(i => i.Book).Where(b => b is not null && b.Kind == "Book" && b.FileFolder != null).ToList();
        var bundleSlugs = order.Items.Where(i => i.Book is { Kind: "Bundle" })
            .SelectMany(i => (i.Book.BundleSlugs ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)).Distinct().ToList();
        var fromBundles = bundleSlugs.Count == 0 ? new List<Book>()
            : await _db.Books.IgnoreQueryFilters().AsNoTracking().Where(b => bundleSlugs.Contains(b.Slug) && b.Kind == "Book").ToListAsync(ct);
        return direct.Concat(fromBundles).GroupBy(b => b.Id).Select(g => g.First()).OrderBy(b => b.SortOrder).ToList();
    }

    [HttpGet("mine")]
    public async Task<IActionResult> Mine(CancellationToken ct)
    {
        var orders = await _db.Orders.AsNoTracking().Where(o => o.UserId == UserId && o.Status != OrderStatus.PendingPayment && o.Status != OrderStatus.PaymentFailed)
            .OrderByDescending(o => o.CreatedAt).Select(Projection).ToListAsync(ct);
        return Ok(ApiResponse<object>.Ok(orders));
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Details(Guid id, CancellationToken ct)
    {
        var order = await _db.Orders.AsNoTracking().Where(o => o.Id == id && o.UserId == UserId).Select(Projection).FirstOrDefaultAsync(ct);
        return order is null ? NotFound(ApiResponse<object>.Failure("Order not found.")) : Ok(ApiResponse<object>.Ok(order));
    }

    /// <summary>Most recent shipping address + account contact, used to prefill checkout on any device.</summary>
    [HttpGet("last-address")]
    public async Task<IActionResult> LastAddress(CancellationToken ct)
    {
        var user = await _db.Users.AsNoTracking().FirstAsync(u => u.Id == UserId, ct);
        var last = await _db.Orders.AsNoTracking().Where(o => o.UserId == UserId).OrderByDescending(o => o.CreatedAt)
            .Select(o => new { name = o.ShipName, phone = o.ShipPhone, line1 = o.ShipLine1, line2 = o.ShipLine2, city = o.ShipCity, state = o.ShipState, pincode = o.ShipPincode })
            .FirstOrDefaultAsync(ct);
        return Ok(ApiResponse<object>.Ok(new
        {
            email = user.Email,
            address = last ?? new { name = $"{user.FirstName} {user.LastName}".Trim(), phone = user.PhoneNumber ?? "", line1 = user.Address ?? "", line2 = (string?)"", city = user.City ?? "", state = "", pincode = "" }
        }));
    }

    /// <summary>Digital PDFs are delivered instantly, so customers cannot self-cancel; refunds go through support (Refund Policy) and the admin.</summary>
    [HttpPost("{id:guid}/cancel")]
    public IActionResult Cancel(Guid id) =>
        BadRequest(ApiResponse<object>.Failure("Digital books are delivered instantly and cannot be cancelled online. For a refund request, contact us as per our Refund Policy."));

    /// <summary>Returns a printable HTML invoice. Available once payment is confirmed.</summary>
    [HttpGet("{id:guid}/invoice")]
    public async Task<IActionResult> InvoiceHtml(Guid id, CancellationToken ct)
    {
        var order = await _db.Orders.AsNoTracking().Include(o => o.Items).Include(o => o.User).FirstOrDefaultAsync(o => o.Id == id, ct);
        if (order is null || (order.UserId != UserId && !User.IsInRole("Admin"))) return NotFound(ApiResponse<object>.Failure("Order not found."));
        if (order.Status is not (OrderStatus.Paid or OrderStatus.Shipped or OrderStatus.Delivered))
            return BadRequest(ApiResponse<object>.Failure("Invoice is available once payment is confirmed."));
        return Content(Invoice.Build(order, isInvoice: true), "text/html", Encoding.UTF8);
    }

    // ───────────── Admin ─────────────

    [Authorize(Roles = "Admin")]
    [HttpGet("admin")]
    public async Task<IActionResult> AdminList([FromQuery] OrderStatus? status, CancellationToken ct)
    {
        var q = _db.Orders.AsNoTracking().Where(o => o.Status != OrderStatus.PendingPayment);
        if (status is not null) q = q.Where(o => o.Status == status);
        return Ok(ApiResponse<object>.Ok(await q.OrderByDescending(o => o.CreatedAt).Select(Projection).ToListAsync(ct)));
    }

    [Authorize(Roles = "Admin")]
    [HttpGet("admin/summary")]
    public async Task<IActionResult> AdminSummary(CancellationToken ct)
    {
        var since = DateTime.UtcNow.AddDays(-30);
        var paid = new[] { OrderStatus.Paid, OrderStatus.Shipped, OrderStatus.Delivered };
        var summary = new
        {
            paidTotal = await _db.Orders.CountAsync(o => paid.Contains(o.Status), ct),
            refunded = await _db.Orders.CountAsync(o => o.Status == OrderStatus.Cancelled, ct),
            revenue30d = await _db.Orders.Where(o => paid.Contains(o.Status) && o.PaidAt >= since).SumAsync(o => (decimal?)o.Total, ct) ?? 0,
            orders30d = await _db.Orders.CountAsync(o => paid.Contains(o.Status) && o.PaidAt >= since, ct),
            leads30d = await _db.SampleLeads.CountAsync(l => l.CreatedAt >= since, ct),
            activeBooks = await _db.Books.CountAsync(b => b.IsActive, ct),
        };
        return Ok(ApiResponse<object>.Ok(summary));
    }

    [Authorize(Roles = "Admin")]
    [HttpPut("{id:guid}/status")]
    public async Task<IActionResult> UpdateStatus(Guid id, [FromBody] StatusRequest r, CancellationToken ct)
    {
        var order = await _db.Orders.Include(o => o.Items).Include(o => o.User).FirstOrDefaultAsync(o => o.Id == id, ct);
        if (order is null) return NotFound(ApiResponse<object>.Failure("Order not found."));
        // Digital store: the only admin action is cancel + full refund.
        if (r.Status != OrderStatus.Cancelled)
            return BadRequest(ApiResponse<object>.Failure("Digital orders can only be cancelled (with a full refund)."));
        if (order.Status is OrderStatus.PendingPayment or OrderStatus.PaymentFailed)
            return BadRequest(ApiResponse<object>.Failure("Order has not been paid."));

        if (order.Status is OrderStatus.Cancelled)
            return BadRequest(ApiResponse<object>.Failure($"Order is already {order.Status}."));

        if (r.Status == OrderStatus.Cancelled)
        {
            await CancelAndRefund(order, string.IsNullOrWhiteSpace(r.Reason) ? "Cancelled by store" : r.Reason.Trim(), ct);
            await _db.SaveChangesAsync(ct);
            return Ok(ApiResponse<object>.Ok(new { order.Id, Status = order.Status.ToString(), order.RefundId }, "Order cancelled and refund initiated."));
        }

        order.Status = r.Status;
        if (r.Status == OrderStatus.Shipped)
        {
            order.ShippedAt = DateTime.UtcNow;
            order.Courier = r.Courier; order.TrackingNumber = r.TrackingNumber;
            SendEmail(order, $"Your order {order.OrderNumber} has shipped",
                Invoice.Simple(order, $"Your books are on the way via {WebUtility.HtmlEncode(r.Courier ?? "courier")}. Tracking no: <b>{WebUtility.HtmlEncode(r.TrackingNumber ?? "-")}</b>"));
        }
        else if (r.Status == OrderStatus.Delivered)
        {
            order.DeliveredAt = DateTime.UtcNow;
            order.ShippedAt ??= order.DeliveredAt;
            SendEmail(order, $"Invoice for order {order.OrderNumber}", Invoice.Build(order, isInvoice: true));
        }
        await _db.SaveChangesAsync(ct);
        return Ok(ApiResponse<object>.Ok(new { order.Id, Status = order.Status.ToString() }, "Order updated."));
    }

    // ───────────── Helpers ─────────────

    private static readonly System.Linq.Expressions.Expression<Func<Order, object>> Projection = o => new
    {
        o.Id, o.OrderNumber, Status = o.Status.ToString(), o.Subtotal, o.ShippingFee, o.Total, o.CreatedAt, o.PaidAt,
        o.ShippedAt, o.DeliveredAt, o.CancelledAt, o.CancelReason, o.RefundId, o.Courier, o.TrackingNumber,
        Customer = o.User.FirstName + " " + o.User.LastName, CustomerEmail = o.User.Email,
        Address = new { o.ShipName, o.ShipPhone, o.ShipLine1, o.ShipLine2, o.ShipCity, o.ShipState, o.ShipPincode },
        Items = o.Items.Select(i => new { i.BookId, i.Title, i.UnitPrice, i.Quantity, i.Book.ImageUrl })
    };


    private async Task CancelAndRefund(Order order, string reason, CancellationToken ct)
    {
        order.Status = OrderStatus.Cancelled;
        order.CancelledAt = DateTime.UtcNow;
        order.CancelReason = reason;
        if (!string.IsNullOrEmpty(order.RazorpayPaymentId) && order.RefundId is null)
        {
            try { order.RefundId = await _razorpay.RefundAsync(order.RazorpayPaymentId, null, ct); }
            catch (Exception ex) { _log.LogError(ex, "Refund failed for {Order} - refund manually in Razorpay dashboard", order.OrderNumber); }
        }
        SendEmail(order, $"Order {order.OrderNumber} cancelled",
            Invoice.Simple(order, $"Your order was cancelled ({WebUtility.HtmlEncode(reason)}). Download links for it are now closed. A full refund of <b>Rs. {order.Total:N0}</b> has been initiated and will reach your account in 5-7 working days."));
    }

    private void SendEmail(Order order, string subject, string html)
    {
        var (to, name) = (order.User.Email, order.ShipName);
        _ = Task.Run(async () =>
        {
            try { await _email.SendHtmlAsync(to, name, subject, html); }
            catch (Exception ex) { _log.LogWarning(ex, "Order email failed for {Order}", order.OrderNumber); }
        });
    }

    private static class Invoice
    {
        private static string E(string? s) => WebUtility.HtmlEncode(s ?? "");
        private static string M(decimal d) => "₹" + d.ToString("N2", new System.Globalization.CultureInfo("en-IN"));

        public static string Simple(Order o, string message) => $"""
            <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px">
              <h2 style="color:#0f172a">UPSC with Eshwar — Book Store</h2>
              <p>Hi {E(o.ShipName)},</p><p>{message}</p>
              <p style="color:#64748b">Order: <b>{E(o.OrderNumber)}</b></p>
            </div>
            """;

        private const string Css = "<style> body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;max-width:800px;margin:24px auto;padding:0 16px;font-size:13px} h1{font-size:20px;margin:0} .m{color:#64748b;font-size:11px} .box{border:1px solid #e2e8f0;border-radius:8px;padding:12px} .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin:16px 0} table.items{width:100%;border-collapse:collapse;margin-top:8px} .items th{background:#f1f5f9;text-align:left;padding:8px} .items td{padding:8px;border-bottom:1px solid #eef2f7;vertical-align:top} .c{text-align:center} .r{text-align:right} .tot td{border:none;padding:4px 8px} .grand td{font-size:15px;font-weight:bold;border-top:2px solid #0f172a;padding-top:8px} .btn{margin-top:16px;padding:10px 22px;background:#0f172a;color:#fff;border:0;border-radius:6px;cursor:pointer} @media print{.btn{display:none}} </style>";

        public static string Build(Order o, bool isInvoice, bool forEmail = false, string? note = null)
        {
            var n = 0;
            var rows = string.Concat(o.Items.Select(i =>
                $"<tr><td>{++n}</td><td>{E(i.Title)}<div class='m'>Digital book (PDF) · licensed to the buyer</div></td><td class='c'>{i.Quantity}</td><td class='r'>{M(i.UnitPrice)}</td><td class='r'>{M(i.UnitPrice * i.Quantity)}</td></tr>"));
            var title = isInvoice ? "Tax Invoice / Bill of Supply" : "Order Confirmation";
            var place = string.Join(", ", new[] { o.ShipCity, o.ShipState, o.ShipPincode }.Where(s => !string.IsNullOrWhiteSpace(s)));
            var addr = $"{E(o.ShipName)}<br>Phone: {E(o.ShipPhone)}{(place.Length > 0 ? "<br>" + E(place) : "")}";
            var status = o.Status == OrderStatus.Cancelled ? $"Cancelled and refunded on {o.CancelledAt:dd MMM yyyy}" : "Paid · PDF delivered instantly (download from My Orders)";
            return $"""
                <!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title} {E(o.OrderNumber)}</title>
                {Css}</head><body>
                  {(note is null ? "" : $"<p style=\"background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;padding:12px;font-size:14px\">Hi {E(o.ShipName)},<br>{note}</p>")}
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;border-bottom:3px solid #C9A84C;padding-bottom:12px">
                    <div><h1>UPSC with Eshwar</h1><div class="m">Book Store · upscwitheshwar.com · upscwitheshwar@gmail.com</div></div>
                    <div style="text-align:right"><b>{title}</b><div class="m">Original for recipient</div></div>
                  </div>
                  <div class="grid">
                    <div class="box"><b>Invoice details</b><br>Invoice no: INV-{E(o.OrderNumber)}<br>Order no: {E(o.OrderNumber)}<br>Order date: {o.CreatedAt:dd MMM yyyy}<br>Invoice date: {(o.PaidAt ?? o.CreatedAt):dd MMM yyyy}</div>
                    <div class="box"><b>Billing address</b><br>{addr}<br>Email: {E(o.User?.Email)}</div>
                    <div class="box"><b>Delivery</b><br>Digital PDF, licensed to {E(o.ShipName)} ({E(o.ShipPhone)})<br>Your mobile number is printed on every page.</div>
                  </div>
                  <table class="items"><tr><th>#</th><th>Description</th><th class="c">Qty</th><th class="r">Unit price</th><th class="r">Amount</th></tr>{rows}</table>
                  <table style="margin-left:auto;margin-top:8px;min-width:260px" class="tot">
                    <tr><td>Subtotal</td><td class="r">{M(o.Subtotal)}</td></tr>
                    {(o.Subtotal + o.ShippingFee > o.Total ? $"<tr><td>Coupon discount</td><td class='r'>- {M(o.Subtotal + o.ShippingFee - o.Total)}</td></tr>" : "")}
                    <tr><td class="m">Inclusive of all taxes</td><td></td></tr>
                    <tr class="grand"><td>Total paid</td><td class="r">{M(o.Total)}</td></tr>
                  </table>
                  <div class="grid">
                    <div class="box"><b>Payment</b><br>Method: Online (Razorpay)<br>Transaction ID: {E(o.RazorpayPaymentId)}<br>Paid on: {o.PaidAt:dd MMM yyyy, hh:mm tt} UTC</div>
                    <div class="box"><b>Status</b><br>{status}</div>
                  </div>
                  <p class="m">This is a computer-generated document and does not require a signature.</p>
                  {(forEmail ? "" : "<button class=\"btn\" onclick=\"window.print()\">Download / Print PDF</button>")}
                </body></html>
                """;
        }
    }
}
