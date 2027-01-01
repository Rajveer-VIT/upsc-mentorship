using Microsoft.AspNetCore.Mvc;
using UpscMentorship.Api.Services;
using UpscMentorship.Shared.Responses;

namespace UpscMentorship.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CouponsController : ControllerBase
{
    /// <summary>The book store offer running right now, or null.</summary>
    [HttpGet("active")]
    public IActionResult Active()
    {
        var c = Coupons.Active(DateTimeOffset.UtcNow);
        return Ok(ApiResponse<object?>.Ok(c is null ? null : new { c.Code, c.Label, c.Percent, endsAt = c.End.UtcDateTime }));
    }
}
