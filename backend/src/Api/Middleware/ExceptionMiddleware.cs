using System.Net;
using System.Text.Json;
using UpscMentorship.Shared.Responses;

namespace UpscMentorship.Api.Middleware;

/// <summary>
/// Global exception handling middleware.
/// </summary>
public class ExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionMiddleware> _logger;

    public ExceptionMiddleware(RequestDelegate next, ILogger<ExceptionMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "An unhandled exception has occurred.");
            await HandleExceptionAsync(context, ex);
        }
    }

    private static Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        context.Response.ContentType = "application/json";
        context.Response.StatusCode = (int)HttpStatusCode.InternalServerError;

        // Details are logged, never sent to clients — except on a developer's own machine.
        var isDev = context.RequestServices.GetService<IHostEnvironment>()?.IsDevelopment() == true;
        var response = ApiResponse<object>.Failure(isDev
            ? $"DEV: {exception.GetBaseException().Message}"
            : "Something went wrong. Please try again in a moment.");

        var json = JsonSerializer.Serialize(response, new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase });
        return context.Response.WriteAsync(json);
    }
}
