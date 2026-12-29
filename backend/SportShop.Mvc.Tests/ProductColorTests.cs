using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SportShop.Mvc.Data;
using SportShop.Mvc.Models;
using SportShop.Mvc.Services;

namespace SportShop.Mvc.Tests;

[Collection("SportShopApp")]
public sealed class ProductColorTests : IClassFixture<SportShopFactory>
{
    private static readonly byte[] TinyPng = Convert.FromBase64String(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=");

    private readonly SportShopFactory _factory;

    public ProductColorTests(SportShopFactory factory) => _factory = factory;

    [Fact]
    public async Task ColorsHaveOwnImagesAndStockPerSizeColorPair()
    {
        var client = _factory.CreateClient();
        await using (var guardScope = _factory.Services.CreateAsyncScope())
        {
            var dataSource = guardScope.ServiceProvider.GetRequiredService<SportShopDbContext>().Database.GetDbConnection().DataSource;
            Assert.StartsWith(Path.GetFullPath(Path.GetTempPath()), Path.GetFullPath(dataSource));
        }
        int productId;
        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<SportShopDbContext>();
            var admin = new Account
            {
                HoTen = "Color Admin", Email = $"color-admin-{Guid.NewGuid():N}@example.com",
                MatKhauMaHoa = "hash", VaiTro = "quan_tri", NgayTao = DateTime.UtcNow,
            };
            var category = new Category { Ten = "Áo", Slug = $"ao-{Guid.NewGuid():N}" };
            db.AddRange(admin, category);
            await db.SaveChangesAsync();
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
                "Bearer", scope.ServiceProvider.GetRequiredService<JwtTokenService>().TaoToken(admin));

            var create = await client.PostAsJsonAsync("/api/san-pham", new
            {
                ten = "Áo chạy bộ",
                gia = 200000,
                danhMucId = category.Id,
                hinhAnh = "/hinh-anh-san-pham/cu.png",
                bienThes = new object[]
                {
                    new { kichThuoc = "M", mauSac = "Đỏ", soLuongTon = 3 },
                    new { kichThuoc = "L", mauSac = "đỏ", soLuongTon = 0 },
                    new { kichThuoc = "M", mauSac = "Xanh", soLuongTon = 7 },
                },
            });
            Assert.Equal(HttpStatusCode.OK, create.StatusCode);
            productId = (await ReadData(create)).GetProperty("id").GetInt32();
        }

        // "Đỏ" và "đỏ" phải gộp thành một màu dù SQLite NOCASE chỉ gộp chữ ASCII.
        var detail = await ReadData(await client.GetAsync($"/api/san-pham/{productId}"));
        var colors = detail.GetProperty("mauSacs").EnumerateArray().ToArray();
        Assert.Equal(2, colors.Length);
        var red = colors.Single(color => color.GetProperty("ten").GetString() == "Đỏ");
        var redId = red.GetProperty("id").GetInt32();
        Assert.Equal(JsonValueKind.Null, red.GetProperty("hinhAnh").ValueKind);
        var variants = detail.GetProperty("bienThes").EnumerateArray().ToArray();
        Assert.Equal(2, variants.Count(variant => variant.GetProperty("mauId").GetInt32() == redId));
        Assert.All(variants.Where(variant => variant.GetProperty("mauId").GetInt32() == redId),
            variant => Assert.Equal("Đỏ", variant.GetProperty("mauSac").GetString()));

        // Trùng cặp size-màu bị chặn; cặp mới thì được tạo.
        var duplicate = await client.PostAsJsonAsync($"/api/san-pham/{productId}/bien-the",
            new { kichThuoc = "M", mauId = redId, soLuongTon = 1 });
        Assert.Equal(HttpStatusCode.Conflict, duplicate.StatusCode);
        var newPair = await client.PostAsJsonAsync($"/api/san-pham/{productId}/bien-the",
            new { kichThuoc = "XL", mauId = redId, soLuongTon = 2 });
        Assert.Equal(HttpStatusCode.OK, newPair.StatusCode);

        // Danh sách cho công cụ tạo ảnh: cả hai màu đều chưa có ảnh.
        var pending = await ReadData(await client.GetAsync($"/api/san-pham/quan-tri/mau?chuaCoAnh=true&sanPhamId={productId}"));
        Assert.Equal(2, pending.GetArrayLength());

        // Tệp không phải ảnh bị từ chối.
        var fake = new MultipartFormDataContent { { new ByteArrayContent("hello"u8.ToArray()), "tep", "a.png" } };
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsync($"/api/san-pham/mau/{redId}/hinh-anh", fake)).StatusCode);

        // Tải ảnh thật cho màu đỏ.
        var upload = new MultipartFormDataContent { { new ByteArrayContent(TinyPng), "tep", "do.png" } };
        var uploadResponse = await client.PostAsync($"/api/san-pham/mau/{redId}/hinh-anh", upload);
        Assert.Equal(HttpStatusCode.OK, uploadResponse.StatusCode);
        var url = (await ReadData(uploadResponse)).GetProperty("hinhAnh").GetString()!;
        Assert.StartsWith("/hinh-anh-san-pham/mau-", url);
        Assert.EndsWith(".png", url);
        Assert.True(File.Exists(Path.Combine(_factory.ImageFolder, Path.GetFileName(url))));

        pending = await ReadData(await client.GetAsync($"/api/san-pham/quan-tri/mau?chuaCoAnh=true&sanPhamId={productId}"));
        Assert.Equal("Xanh", pending.EnumerateArray().Single().GetProperty("tenMau").GetString());

        // Gán ảnh chỉ nhận tệp có sẵn trong thư mục ảnh.
        var outside = await client.PutAsJsonAsync($"/api/san-pham/mau/{redId}/hinh-anh", new { hinhAnh = "/hinh-anh-san-pham/../appsettings.json" });
        Assert.Equal(HttpStatusCode.BadRequest, outside.StatusCode);

        // Giỏ hàng dùng ảnh theo màu; màu chưa có ảnh dùng ảnh sản phẩm cũ.
        var redVariantId = variants.First(variant => variant.GetProperty("mauId").GetInt32() == redId
            && variant.GetProperty("soLuongTon").GetInt32() > 0).GetProperty("id").GetInt32();
        var blueVariantId = variants.Single(variant => variant.GetProperty("mauId").GetInt32() != redId).GetProperty("id").GetInt32();
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsJsonAsync("/api/gio-hang",
            new { sanPhamId = productId, bienTheId = redVariantId, soLuong = 1 })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsJsonAsync("/api/gio-hang",
            new { sanPhamId = productId, bienTheId = blueVariantId, soLuong = 1 })).StatusCode);
        var cart = (await ReadData(await client.GetAsync("/api/gio-hang"))).GetProperty("danhSach").EnumerateArray().ToArray();
        Assert.Equal(url, cart.Single(item => item.GetProperty("bienTheId").GetInt32() == redVariantId).GetProperty("hinhAnh").GetString());
        Assert.Equal("/hinh-anh-san-pham/cu.png",
            cart.Single(item => item.GetProperty("bienTheId").GetInt32() == blueVariantId).GetProperty("hinhAnh").GetString());

        // Giỏ hàng trả tồn kho của đúng cặp size-màu; tăng quá tồn bị chặn kèm số còn lại.
        var redLine = cart.Single(item => item.GetProperty("bienTheId").GetInt32() == redVariantId);
        Assert.Equal(3, redLine.GetProperty("tonKho").GetInt32());
        var tooMany = await client.PutAsJsonAsync($"/api/gio-hang/{redLine.GetProperty("chiTietId").GetInt32()}", new { soLuong = 4 });
        Assert.Equal(HttpStatusCode.Conflict, tooMany.StatusCode);
        Assert.Contains("M / Đỏ chỉ còn 3", await tooMany.Content.ReadAsStringAsync());

        // Đơn hàng lưu size/màu/ảnh lúc đặt.
        var order = await ReadData(await client.PostAsJsonAsync("/api/don-hang",
            new { diaChiNhan = "12 Đường Thử", soDienThoaiNhan = "0901234567" }));
        var orderId = order.GetProperty("id").GetInt32();
        var redOrderLine = order.GetProperty("chiTiet").EnumerateArray()
            .Single(line => line.GetProperty("mauSac").GetString() == "Đỏ");
        Assert.Equal("M", redOrderLine.GetProperty("kichThuoc").GetString());
        Assert.Equal(url, redOrderLine.GetProperty("hinhAnh").GetString());

        // Không ngừng được màu còn biến thể đang bán; đổi tên màu cập nhật cả chữ mauSac của biến thể.
        Assert.Equal(HttpStatusCode.Conflict, (await client.DeleteAsync($"/api/san-pham/mau/{redId}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync($"/api/san-pham/mau/{redId}",
            new { ten = "Đỏ đô", maHex = "#8b0000" })).StatusCode);
        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<SportShopDbContext>();
            Assert.All(await db.BienTheSanPham.Where(variant => variant.MauId == redId).ToListAsync(),
                variant => Assert.Equal("Đỏ đô", variant.MauSac));
            Assert.Equal("#8B0000", (await db.MauSanPham.SingleAsync(color => color.Id == redId)).MaHex);
        }
        // Đơn cũ vẫn ghi màu lúc đặt, không đổi theo tên màu mới.
        var savedOrder = await ReadData(await client.GetAsync($"/api/don-hang/{orderId}"));
        Assert.Contains(savedOrder.GetProperty("chiTiet").EnumerateArray(), line => line.GetProperty("mauSac").GetString() == "Đỏ");
        Assert.DoesNotContain(savedOrder.GetProperty("chiTiet").EnumerateArray(), line => line.GetProperty("mauSac").GetString() == "Đỏ đô");
    }

    [Fact]
    public async Task ProductWithoutColorsKeepsCurrentImage()
    {
        var client = _factory.CreateClient();
        int productId;
        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<SportShopDbContext>();
            var product = new Product
            {
                Ten = "Bóng cũ", Gia = 100, HinhAnh = "/hinh-anh-san-pham/bong.png", TrangThai = "dang_ban", NgayTao = DateTime.UtcNow,
                BienThes = [new ProductVariant { Sku = $"OLD-{Guid.NewGuid():N}"[..20], SoLuongTon = 4, TrangThai = "dang_ban" }],
            };
            db.SanPham.Add(product);
            await db.SaveChangesAsync();
            productId = product.Id;
        }

        var detail = await ReadData(await client.GetAsync($"/api/san-pham/{productId}"));
        Assert.Equal("/hinh-anh-san-pham/bong.png", detail.GetProperty("hinhAnh").GetString());
        Assert.Equal(0, detail.GetProperty("mauSacs").GetArrayLength());
        Assert.Equal(JsonValueKind.Null, detail.GetProperty("bienThes")[0].GetProperty("mauId").ValueKind);
    }

    private static async Task<JsonElement> ReadData(HttpResponseMessage response)
    {
        var text = await response.Content.ReadAsStringAsync();
        Assert.True(response.IsSuccessStatusCode, text);
        using var json = JsonDocument.Parse(text);
        return json.RootElement.GetProperty("duLieu").Clone();
    }
}
