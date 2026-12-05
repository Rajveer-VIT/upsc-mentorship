using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.Text;
using UpscMentorship.Infrastructure.Persistence;
using UpscMentorship.Infrastructure.Persistence.Repositories;
using UpscMentorship.Infrastructure.Services;
using UpscMentorship.Application.Interfaces;

namespace UpscMentorship.Api.Extensions;

/// <summary>
/// Extension methods for clean DI registration.
/// </summary>
public static class ServiceCollectionExtensions
{
    public static bool IsSqlite(IConfiguration configuration) =>
        string.Equals(configuration["DatabaseProvider"], "Sqlite", StringComparison.OrdinalIgnoreCase);

    /// <summary>
    /// Registers database context and related services.
    /// </summary>
    public static IServiceCollection AddInfrastructureServices(this IServiceCollection services, IConfiguration configuration)
    {
        // DatabaseProvider=Sqlite → local file DB for development (set in appsettings.Development.json).
        services.AddDbContext<AppDbContext>(options =>
        {
            var cs = configuration.GetConnectionString("DefaultConnection");
            if (IsSqlite(configuration)) options.UseSqlite(cs);
            else options.UseSqlServer(cs, sql => sql.EnableRetryOnFailure(3));
        });
            
        // Repositories and external services
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IQuizRepository, QuizRepository>();
        services.AddScoped<IMentorshipApplicationRepository, MentorshipApplicationRepository>();
        services.AddScoped<IContactInquiryRepository, ContactInquiryRepository>();
        services.AddScoped<ICallBookingRepository, CallBookingRepository>();
        services.AddScoped<IJwtService, JwtService>();
        services.AddScoped<IEmailService, EmailService>();
        services.AddSingleton<IRazorpayService, RazorpayService>();
        
        return services;
    }

    /// <summary>
    /// Registers JWT Authentication services.
    /// </summary>
    public static IServiceCollection AddJwtAuthentication(this IServiceCollection services, IConfiguration configuration)
    {
        var jwtSettings = configuration.GetSection("JwtSettings");
        var secretKey = jwtSettings["SecretKey"]!; // validated at startup in Program.cs

        services.AddAuthentication(options =>
        {
            options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
            options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
        })
        .AddJwtBearer(options =>
        {
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                ValidIssuer = jwtSettings["Issuer"],
                ValidAudience = jwtSettings["Audience"],
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secretKey)),
                RoleClaimType = System.Security.Claims.ClaimTypes.Role
            };
        });

        return services;
    }

    /// <summary>
    /// Configures CORS policy.
    /// </summary>
    public static IServiceCollection AddCorsPolicy(this IServiceCollection services, IConfiguration configuration)
    {
        var allowedOrigins = (configuration.GetSection("AllowedOrigins").Get<string[]>() ?? Array.Empty<string>())
            .Select(o => o.TrimEnd('/')).ToHashSet(StringComparer.OrdinalIgnoreCase);
        // Host suffixes for Vercel preview deployments, e.g. "-rajveer-singhs-projects-498636d3.vercel.app".
        // Keep these specific to your own Vercel team so other people's sites cannot call the API.
        var allowedSuffixes = configuration.GetSection("AllowedOriginSuffixes").Get<string[]>() ?? Array.Empty<string>();

        bool IsAllowed(string origin) =>
            allowedOrigins.Contains(origin.TrimEnd('/')) ||
            (Uri.TryCreate(origin, UriKind.Absolute, out var u) && u.Scheme == Uri.UriSchemeHttps &&
             allowedSuffixes.Any(s => u.Host.EndsWith(s, StringComparison.OrdinalIgnoreCase)));

        services.AddCors(options =>
        {
            options.AddPolicy("AllowFrontend",
                builder => builder
                    .SetIsOriginAllowed(IsAllowed)
                    .AllowAnyMethod()
                    .AllowAnyHeader()
                    .AllowCredentials());
        });

        return services;
    }

    /// <summary>
    /// Per-client-IP rate limiting (real IP comes from X-Forwarded-For via UseForwardedHeaders).
    /// Auth endpoints get a strict budget against password guessing; everything else a generous one.
    /// </summary>
    public static IServiceCollection AddApiRateLimiter(this IServiceCollection services)
    {
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = Microsoft.AspNetCore.Http.StatusCodes.Status429TooManyRequests;
            options.GlobalLimiter = System.Threading.RateLimiting.PartitionedRateLimiter.Create<HttpContext, string>(ctx =>
            {
                var ip = ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown";
                var isAuth = ctx.Request.Path.StartsWithSegments("/api/auth") && HttpMethods.IsPost(ctx.Request.Method);
                return System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(
                    (isAuth ? "auth:" : "api:") + ip,
                    _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions
                    {
                        PermitLimit = isAuth ? 10 : 120,
                        Window = TimeSpan.FromMinutes(1),
                        QueueLimit = 0,
                        AutoReplenishment = true
                    });
            });
        });

        return services;
    }
}
