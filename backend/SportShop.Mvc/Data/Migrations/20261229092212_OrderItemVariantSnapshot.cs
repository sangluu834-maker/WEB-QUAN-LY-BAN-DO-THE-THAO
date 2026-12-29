using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SportShop.Mvc.Data.Migrations
{
    /// <inheritdoc />
    public partial class OrderItemVariantSnapshot : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "hinhAnh",
                table: "don_hang_chi_tiet",
                type: "TEXT",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "kichThuoc",
                table: "don_hang_chi_tiet",
                type: "TEXT",
                maxLength: 32,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "mauSac",
                table: "don_hang_chi_tiet",
                type: "TEXT",
                maxLength: 50,
                nullable: true);

            // Đơn cũ: chép size, màu và ảnh từ biến thể/màu hiện tại vào dòng đơn hàng.
            migrationBuilder.Sql("""
                UPDATE "don_hang_chi_tiet"
                SET "kichThuoc" = (SELECT b."kichThuoc" FROM "san_pham_bien_the" b WHERE b."id" = "don_hang_chi_tiet"."bienTheId"),
                    "mauSac" = (SELECT b."mauSac" FROM "san_pham_bien_the" b WHERE b."id" = "don_hang_chi_tiet"."bienTheId"),
                    "hinhAnh" = (SELECT m."hinhAnh" FROM "san_pham_bien_the" b JOIN "san_pham_mau" m ON m."id" = b."mauId"
                                 WHERE b."id" = "don_hang_chi_tiet"."bienTheId" AND m."hinhAnh" IS NOT NULL AND m."hinhAnh" <> '')
                WHERE "bienTheId" IS NOT NULL;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "hinhAnh",
                table: "don_hang_chi_tiet");

            migrationBuilder.DropColumn(
                name: "kichThuoc",
                table: "don_hang_chi_tiet");

            migrationBuilder.DropColumn(
                name: "mauSac",
                table: "don_hang_chi_tiet");
        }
    }
}
