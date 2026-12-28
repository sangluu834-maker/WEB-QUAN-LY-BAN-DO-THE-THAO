using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using SportShop.Mvc.Data;
using SportShop.Mvc.Models;

namespace SportShop.Mvc.Services;

/// <summary>Tìm/tạo màu của sản phẩm và gán màu cho biến thể (giữ cột chữ mauSac đồng bộ).</summary>
public sealed partial class ProductColorService(SportShopDbContext db)
{
    public static string? NormalizeName(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    public static bool IsValidHex(string? value) =>
        value is null || HexPattern().IsMatch(value);

    public static string? NormalizeHex(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim().ToUpperInvariant();

    /// <summary>
    /// SQLite NOCASE chỉ gộp chữ ASCII, nên so trùng tên màu bằng OrdinalIgnoreCase ở C#
    /// để "Đỏ" và "đỏ" được coi là một màu.
    /// </summary>
    public async Task<ProductColor?> FindByNameAsync(int productId, string name, int? exceptId = null)
    {
        var colors = await db.MauSanPham.Where(color => color.SanPhamId == productId).ToListAsync();
        return colors.FirstOrDefault(color => color.Id != exceptId
            && string.Equals(color.Ten.Trim(), name, StringComparison.OrdinalIgnoreCase));
    }

    /// <summary>
    /// Ưu tiên mauId; nếu chỉ có tên màu dạng chữ thì tìm màu trùng tên hoặc tạo màu mới.
    /// Trả về (màu hoặc null nếu không có màu, lỗi).
    /// </summary>
    public async Task<(ProductColor? Color, string? Error)> ResolveAsync(int productId, int? colorId, string? colorName)
    {
        if (colorId.HasValue)
        {
            var byId = await db.MauSanPham.SingleOrDefaultAsync(color => color.Id == colorId.Value);
            if (byId is null || byId.SanPhamId != productId)
                return (null, "Màu không thuộc sản phẩm này.");
            if (byId.TrangThai != "dang_ban")
                return (null, "Màu đã ngừng sử dụng.");
            return (byId, null);
        }

        var name = NormalizeName(colorName);
        if (name is null)
            return (null, null);
        if (name.Length > 50)
            return (null, "Tên màu tối đa 50 ký tự.");
        var existing = await FindByNameAsync(productId, name);
        if (existing is not null)
        {
            existing.TrangThai = "dang_ban";
            return (existing, null);
        }

        var order = await db.MauSanPham.Where(color => color.SanPhamId == productId)
            .Select(color => (int?)color.ThuTu).MaxAsync() ?? -1;
        var created = new ProductColor { SanPhamId = productId, Ten = name, ThuTu = order + 1, TrangThai = "dang_ban" };
        db.MauSanPham.Add(created);
        await db.SaveChangesAsync();
        return (created, null);
    }

    public static void Apply(ProductVariant variant, ProductColor? color)
    {
        variant.MauId = color?.Id;
        variant.Mau = color;
        variant.MauSac = color?.Ten;
    }

    public static object View(ProductColor color) => new
    {
        color.Id,
        color.SanPhamId,
        color.Ten,
        color.MaHex,
        color.HinhAnh,
        color.ThuTu,
        color.TrangThai,
    };

    [GeneratedRegex("^#[0-9A-Fa-f]{6}$")]
    private static partial Regex HexPattern();
}
