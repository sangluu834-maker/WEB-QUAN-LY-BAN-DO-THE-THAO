using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SportShop.Mvc.Data;
using SportShop.Mvc.Models;
using SportShop.Mvc.Services;

namespace SportShop.Mvc.Controllers;

/// <summary>Quản lý màu sản phẩm và ảnh theo màu (dùng cho trang quản trị và công cụ tạo ảnh tự động).</summary>
[Route("api/san-pham")]
[Authorize(Roles = "quan_tri")]
public sealed class MauSanPhamController(
    SportShopDbContext db,
    ProductColorService colors,
    ImageStorageService images) : ApiControllerBase
{
    private const long UploadLimit = ImageStorageService.MaxBytes + 1024 * 1024;

    /// <summary>Danh sách màu để công cụ tạo ảnh lấy việc; chuaCoAnh=true chỉ lấy màu chưa có ảnh.</summary>
    [HttpGet("quan-tri/mau")]
    public async Task<IActionResult> ListForAdmin(
        [FromQuery] bool chuaCoAnh = false,
        [FromQuery] int? sanPhamId = null,
        [FromQuery] int soLuong = 100)
    {
        if (soLuong is < 1 or > 500)
            return Failure(StatusCodes.Status400BadRequest, "soLuong phải từ 1 đến 500");
        var query = db.MauSanPham.AsNoTracking()
            .Where(color => color.TrangThai == "dang_ban" && color.SanPham.TrangThai == "dang_ban");
        if (sanPhamId.HasValue)
            query = query.Where(color => color.SanPhamId == sanPhamId.Value);
        if (chuaCoAnh)
            query = query.Where(color => color.HinhAnh == null || color.HinhAnh == "");
        var rows = await query.OrderBy(color => color.SanPhamId).ThenBy(color => color.ThuTu).ThenBy(color => color.Id)
            .Take(soLuong)
            .Select(color => new
            {
                mauId = color.Id,
                color.SanPhamId,
                tenSanPham = color.SanPham.Ten,
                moTa = color.SanPham.MoTa,
                tenDanhMuc = color.SanPham.DanhMuc == null ? null : color.SanPham.DanhMuc.Ten,
                thuongHieu = color.SanPham.ThuongHieu,
                monTheThao = color.SanPham.MonTheThao,
                anhSanPham = color.SanPham.HinhAnh,
                tenMau = color.Ten,
                color.MaHex,
                color.HinhAnh,
            })
            .ToListAsync();
        return Success(rows);
    }

    [HttpPost("{productId:int}/mau")]
    public async Task<IActionResult> Create(int productId, ColorRequest request)
    {
        if (!await db.SanPham.AnyAsync(product => product.Id == productId))
            return Failure(StatusCodes.Status404NotFound, "Không tìm thấy sản phẩm");
        var (name, hex, error) = Validate(request);
        if (error is not null)
            return Failure(StatusCodes.Status400BadRequest, error);
        if (await colors.FindByNameAsync(productId, name!) is not null)
            return Failure(StatusCodes.Status409Conflict, "Sản phẩm đã có màu này");

        var order = request.ThuTu ?? (await db.MauSanPham.Where(color => color.SanPhamId == productId)
            .Select(color => (int?)color.ThuTu).MaxAsync() ?? -1) + 1;
        var color = new ProductColor { SanPhamId = productId, Ten = name!, MaHex = hex, ThuTu = order, TrangThai = "dang_ban" };
        db.MauSanPham.Add(color);
        await db.SaveChangesAsync();
        return Success(ProductColorService.View(color), "Tạo màu thành công");
    }

    [HttpPut("mau/{id:int}")]
    public async Task<IActionResult> Update(int id, ColorRequest request)
    {
        var color = await db.MauSanPham.SingleOrDefaultAsync(item => item.Id == id);
        if (color is null)
            return Failure(StatusCodes.Status404NotFound, "Không tìm thấy màu");
        var (name, hex, error) = Validate(request);
        if (error is not null)
            return Failure(StatusCodes.Status400BadRequest, error);
        if (await colors.FindByNameAsync(color.SanPhamId, name!, color.Id) is not null)
            return Failure(StatusCodes.Status409Conflict, "Sản phẩm đã có màu này");

        color.Ten = name!;
        color.MaHex = hex;
        if (request.ThuTu.HasValue)
            color.ThuTu = request.ThuTu.Value;
        await db.BienTheSanPham.Where(variant => variant.MauId == id)
            .ExecuteUpdateAsync(setters => setters.SetProperty(variant => variant.MauSac, name));
        await db.SaveChangesAsync();
        return Success(ProductColorService.View(color), "Cập nhật màu thành công");
    }

    [HttpDelete("mau/{id:int}")]
    public async Task<IActionResult> Disable(int id)
    {
        var color = await db.MauSanPham.SingleOrDefaultAsync(item => item.Id == id);
        if (color is null)
            return Failure(StatusCodes.Status404NotFound, "Không tìm thấy màu");
        if (await db.BienTheSanPham.AnyAsync(variant => variant.MauId == id && variant.TrangThai == "dang_ban"))
            return Failure(StatusCodes.Status409Conflict, "Hãy ngừng các biến thể đang bán của màu này trước.");
        color.TrangThai = "ngung_kinh_doanh";
        await db.SaveChangesAsync();
        return Success(ProductColorService.View(color), "Đã ngừng sử dụng màu");
    }

    /// <summary>Tải ảnh lên cho một màu (multipart/form-data, trường "tep").</summary>
    [HttpPost("mau/{id:int}/hinh-anh")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(UploadLimit)]
    [RequestFormLimits(MultipartBodyLengthLimit = UploadLimit)]
    public async Task<IActionResult> UploadColorImage(int id, IFormFile? tep, CancellationToken cancellationToken)
    {
        var color = await db.MauSanPham.SingleOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (color is null)
            return Failure(StatusCodes.Status404NotFound, "Không tìm thấy màu");
        var (url, error) = await images.SaveAsync(tep, $"mau-{id}", cancellationToken);
        if (error is not null)
            return Failure(StatusCodes.Status400BadRequest, error);
        color.HinhAnh = url;
        await db.SaveChangesAsync(cancellationToken);
        return Success(ProductColorService.View(color), "Đã cập nhật ảnh cho màu");
    }

    /// <summary>Gán ảnh có sẵn trong thư mục ảnh cho màu, hoặc gửi null để bỏ ảnh (quay về ảnh sản phẩm).</summary>
    [HttpPut("mau/{id:int}/hinh-anh")]
    public async Task<IActionResult> AssignColorImage(int id, AssignImageRequest request)
    {
        var color = await db.MauSanPham.SingleOrDefaultAsync(item => item.Id == id);
        if (color is null)
            return Failure(StatusCodes.Status404NotFound, "Không tìm thấy màu");
        var url = string.IsNullOrWhiteSpace(request.HinhAnh) ? null : request.HinhAnh.Trim();
        if (url is not null && !images.IsExistingImageUrl(url))
            return Failure(StatusCodes.Status400BadRequest, "Ảnh phải là tệp có sẵn trong /hinh-anh-san-pham/");
        color.HinhAnh = url;
        await db.SaveChangesAsync();
        return Success(ProductColorService.View(color), url is null ? "Đã bỏ ảnh của màu" : "Đã gán ảnh cho màu");
    }

    /// <summary>Tải ảnh chính của sản phẩm, chỉ đổi hinhAnh (không ghi đè các trường khác như PUT sản phẩm).</summary>
    [HttpPost("{productId:int}/hinh-anh")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(UploadLimit)]
    [RequestFormLimits(MultipartBodyLengthLimit = UploadLimit)]
    public async Task<IActionResult> UploadProductImage(int productId, IFormFile? tep, CancellationToken cancellationToken)
    {
        var product = await db.SanPham.SingleOrDefaultAsync(item => item.Id == productId, cancellationToken);
        if (product is null)
            return Failure(StatusCodes.Status404NotFound, "Không tìm thấy sản phẩm");
        var (url, error) = await images.SaveAsync(tep, $"sp-{productId}", cancellationToken);
        if (error is not null)
            return Failure(StatusCodes.Status400BadRequest, error);
        product.HinhAnh = url;
        await db.SaveChangesAsync(cancellationToken);
        return Success(new { product.Id, product.HinhAnh }, "Đã cập nhật ảnh sản phẩm");
    }

    private static (string? Name, string? Hex, string? Error) Validate(ColorRequest request)
    {
        var name = ProductColorService.NormalizeName(request.Ten);
        if (name is null)
            return (null, null, "Tên màu không được để trống");
        var hex = ProductColorService.NormalizeHex(request.MaHex);
        if (!ProductColorService.IsValidHex(hex))
            return (null, null, "Mã màu phải có dạng #RRGGBB");
        return (name, hex, null);
    }

    public sealed record ColorRequest(
        [param: Required, StringLength(50, MinimumLength = 1)] string Ten,
        [param: StringLength(7)] string? MaHex,
        [param: Range(0, 10_000)] int? ThuTu);

    public sealed record AssignImageRequest([param: StringLength(500)] string? HinhAnh);
}
