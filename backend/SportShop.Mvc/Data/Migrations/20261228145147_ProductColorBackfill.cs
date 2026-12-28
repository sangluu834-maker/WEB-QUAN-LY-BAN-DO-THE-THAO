using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SportShop.Mvc.Data.Migrations
{
    /// <inheritdoc />
    public partial class ProductColorBackfill : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Chuyển dữ liệu cũ: mỗi tên màu (chữ) khác nhau trên biến thể thành một dòng màu,
            // rồi gán mauId cho biến thể. Màu mới chưa có ảnh nên giao diện dùng ảnh sản phẩm hiện tại.
            migrationBuilder.Sql("""
                INSERT INTO "san_pham_mau" ("sanPhamId", "ten", "maHex", "hinhAnh", "thuTu", "trangThai")
                SELECT "sanPhamId", MIN(trim("mauSac")), NULL, NULL, 0, 'dang_ban'
                FROM "san_pham_bien_the"
                WHERE "mauSac" IS NOT NULL AND length(trim("mauSac")) > 0
                GROUP BY "sanPhamId", trim("mauSac") COLLATE NOCASE;

                UPDATE "san_pham_bien_the"
                SET "mauId" = (
                    SELECT m."id" FROM "san_pham_mau" m
                    WHERE m."sanPhamId" = "san_pham_bien_the"."sanPhamId"
                      AND m."ten" = trim("san_pham_bien_the"."mauSac") COLLATE NOCASE)
                WHERE "mauSac" IS NOT NULL AND length(trim("mauSac")) > 0;

                UPDATE "san_pham_bien_the"
                SET "mauSac" = (SELECT m."ten" FROM "san_pham_mau" m WHERE m."id" = "san_pham_bien_the"."mauId")
                WHERE "mauId" IS NOT NULL;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""UPDATE "san_pham_bien_the" SET "mauId" = NULL; DELETE FROM "san_pham_mau";""");
        }
    }
}
