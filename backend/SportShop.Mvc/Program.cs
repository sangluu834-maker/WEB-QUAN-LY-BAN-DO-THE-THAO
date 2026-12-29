using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.IdentityModel.Tokens;
using SportShop.Mvc.Data;
using SportShop.Mvc.Models;
using SportShop.Mvc.Services;
using Microsoft.AspNetCore.SignalR; // Thêm namespace SignalR

var builder = WebApplication.CreateBuilder(args);
var isMigrationOnly = args.Contains("--migrate-only", StringComparer.Ordinal);
var isSeedOnly = args.Contains("--seed-only", StringComparer.Ordinal);
if (isSeedOnly && builder.Environment.IsProduction())
    throw new InvalidOperationException("Không nạp tài khoản và dữ liệu demo trong môi trường production.");

var jwtSecret = builder.Configuration["JWT_SECRET"]?.Trim();
if (string.IsNullOrWhiteSpace(jwtSecret) && builder.Environment.IsDevelopment())
    jwtSecret = "SportShop_Dev_JWT_Secret_2026_1234567890";
if ((isMigrationOnly || isSeedOnly) && string.IsNullOrWhiteSpace(jwtSecret))
    jwtSecret = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
if (string.IsNullOrWhiteSpace(jwtSecret) || Encoding.UTF8.GetByteCount(jwtSecret) < 32)
{
    throw new InvalidOperationException("JWT_SECRET phải được cấu hình bằng chuỗi riêng tư có ít nhất 32 byte.");
}

var repositoryRoot = Path.GetFullPath(Path.Combine(builder.Environment.ContentRootPath, "..", ".."));
var databasePath = builder.Configuration["DUONG_DAN_CSDL"] ?? "./database/quan_ly_sportshop.sqlite";
var fullDatabasePath = Path.IsPathRooted(databasePath)
    ? Path.GetFullPath(databasePath)
    : Path.GetFullPath(Path.Combine(repositoryRoot, databasePath));
var connectionString = $"Data Source={fullDatabasePath}";
var frontendPath = Path.Combine(repositoryRoot, "frontend");
if (!Directory.Exists(frontendPath))
{
    throw new DirectoryNotFoundException($"Không tìm thấy thư mục giao diện: {frontendPath}");
}
builder.Environment.WebRootPath = frontendPath;
builder.Environment.WebRootFileProvider = new PhysicalFileProvider(frontendPath);

builder.Services
    .AddControllersWithViews()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    })
    .ConfigureApiBehaviorOptions(options =>
    {
        options.InvalidModelStateResponseFactory = context =>
        {
            var message = context.ModelState.Values
                .SelectMany(value => value.Errors)
                .Select(error => error.ErrorMessage)
                .FirstOrDefault() ?? "Dữ liệu không hợp lệ";
            return new Microsoft.AspNetCore.Mvc.BadRequestObjectResult(ApiResponse<object>.Fail(message));
        };
    });

builder.Services.AddDbContext<SportShopDbContext>(options => options.UseSqlite(connectionString));
builder.Services.AddScoped<JwtTokenService>();
builder.Services.AddScoped<InventoryService>();
builder.Services.AddScoped<ProductColorService>();
builder.Services.AddScoped<ImageStorageService>();
builder.Services.AddScoped<OrderMaintenanceService>();
builder.Services.AddHostedService<OrderMaintenanceHostedService>();

// >>> PHẦN 1 BỔ SUNG: Đăng ký dịch vụ SignalR <<<
builder.Services.AddSignalR();

builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
    policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = false,
            ValidateAudience = false,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30),
            RoleClaimType = System.Security.Claims.ClaimTypes.Role,
            NameClaimType = System.Security.Claims.ClaimTypes.NameIdentifier,
        };
    });
builder.Services.AddRateLimiter(options =>
{
    options.AddFixedWindowLimiter("api", limiter =>
    {
        limiter.PermitLimit = builder.Configuration.GetValue("GIOI_HAN_SO_YEU_CAU", 100);
        limiter.Window = TimeSpan.FromMilliseconds(builder.Configuration.GetValue("GIOI_HAN_THOI_GIAN_MS", 900_000));
        limiter.QueueLimit = 0;
    });
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, _) =>
    {
        context.HttpContext.Response.ContentType = "application/json";
        await context.HttpContext.Response.WriteAsJsonAsync(ApiResponse<object>.Fail("Bạn gửi yêu cầu quá nhanh, vui lòng thử lại sau."));
    };
});

var app = builder.Build();
Directory.CreateDirectory(Path.GetDirectoryName(fullDatabasePath)!);
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<SportShopDbContext>();
    await DatabaseMigrationService.MigrateAsync(db, app.Logger);
}

if (isMigrationOnly)
    return;

if (isSeedOnly)
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<SportShopDbContext>();
    await DemoDataSeeder.SeedAsync(db, app.Environment.IsProduction());
    app.Logger.LogInformation("Đã nạp dữ liệu demo vào CSDL {DatabasePath}", fullDatabasePath);
    return;
}

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler(errorApp => errorApp.Run(async context =>
    {
        var exception = context.Features.Get<Microsoft.AspNetCore.Diagnostics.IExceptionHandlerFeature>()?.Error;
        app.Logger.LogError(exception, "Unhandled request exception");
        context.Response.StatusCode = StatusCodes.Status500InternalServerError;
        context.Response.ContentType = "application/json";
        await context.Response.WriteAsJsonAsync(ApiResponse<object>.Fail("Đã xảy ra lỗi máy chủ."));
    }));
    app.UseHsts();
}
else
{
    app.UseExceptionHandler(errorApp => errorApp.Run(async context =>
    {
        var exception = context.Features.Get<Microsoft.AspNetCore.Diagnostics.IExceptionHandlerFeature>()?.Error;
        app.Logger.LogError(exception, "Unhandled request exception");
        context.Response.StatusCode = StatusCodes.Status500InternalServerError;
        context.Response.ContentType = "application/json";
        await context.Response.WriteAsJsonAsync(ApiResponse<object>.Fail("Đã xảy ra lỗi máy chủ."));
    }));
}

// Ảnh tải lên có thể nằm ngoài thư mục frontend (ví dụ ổ đĩa bền trên Render) qua THU_MUC_ANH_SAN_PHAM.
// Phục vụ thư mục đó ở cùng đường dẫn /hinh-anh-san-pham; ảnh không có ở đó sẽ rơi xuống thư mục frontend.
var uploadedImageFolder = app.Configuration["THU_MUC_ANH_SAN_PHAM"];
if (!string.IsNullOrWhiteSpace(uploadedImageFolder))
{
    var fullUploadedImageFolder = Path.GetFullPath(uploadedImageFolder);
    Directory.CreateDirectory(fullUploadedImageFolder);
    app.UseStaticFiles(new StaticFileOptions
    {
        FileProvider = new PhysicalFileProvider(fullUploadedImageFolder),
        RequestPath = "/hinh-anh-san-pham",
    });
}
// JS/CSS/HTML không có tên kèm phiên bản, nên bắt trình duyệt hỏi lại máy chủ (ETag) mỗi lần,
// tránh khách giữ mã giao diện cũ sau khi deploy. Ảnh vẫn được lưu đệm như bình thường.
app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = context =>
    {
        var extension = Path.GetExtension(context.File.Name);
        if (extension is ".js" or ".css" or ".html")
            context.Context.Response.Headers.CacheControl = "no-cache";
    },
});
app.UseRouting();
app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers().RequireRateLimiting("api");

// >>> PHẦN 2 BỔ SUNG: Cấu hình Hub SignalR và Endpoint nội bộ nhận thông báo từ Node.js <<<
app.MapHub<SportShop.Mvc.Hubs.ThongBaoHub>("/hubs/thong-bao");

app.MapPost("/api/internal/day-thong-bao", async (ThongBaoRealtimeDto dto, IHubContext<SportShop.Mvc.Hubs.ThongBaoHub> hub) =>
{
    if (!string.IsNullOrEmpty(dto.TaiKhoanId))
    {
        await hub.Clients.Group($"user_{dto.TaiKhoanId}").SendAsync("NhanThongBao", dto);
    }
    else
    {
        await hub.Clients.Group("quan_tri_vien").SendAsync("NhanThongBaoQuanTri", dto);
    }

    return Results.Ok(new { thanhCong = true });
});
// =======================================================================================

app.MapControllerRoute(name: "default", pattern: "{controller=Frontend}/{action=Index}/{id?}");
app.Run();

// >>> PHẦN 3 BỔ SUNG: Khai báo Record DTO ở cuối file <<<
public record ThongBaoRealtimeDto(string? TaiKhoanId, string TieuDe, string NoiDung, string Loai);

public partial class Program;