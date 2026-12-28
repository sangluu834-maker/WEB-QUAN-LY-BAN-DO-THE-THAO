using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SportShop.Mvc.Data.Migrations
{
    /// <inheritdoc />
    public partial class ProductColorImages : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "mauId",
                table: "san_pham_bien_the",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "san_pham_mau",
                columns: table => new
                {
                    id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    sanPhamId = table.Column<int>(type: "INTEGER", nullable: false),
                    ten = table.Column<string>(type: "TEXT", maxLength: 50, nullable: false, collation: "NOCASE"),
                    maHex = table.Column<string>(type: "TEXT", maxLength: 7, nullable: true),
                    hinhAnh = table.Column<string>(type: "TEXT", maxLength: 500, nullable: true),
                    thuTu = table.Column<int>(type: "INTEGER", nullable: false),
                    trangThai = table.Column<string>(type: "TEXT", maxLength: 30, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_san_pham_mau", x => x.id);
                    table.CheckConstraint("ck_san_pham_mau_ten", "length(trim(ten)) > 0");
                    table.CheckConstraint("ck_san_pham_mau_trangThai", "trangThai IN ('dang_ban', 'ngung_kinh_doanh')");
                    table.ForeignKey(
                        name: "FK_san_pham_mau_san_pham_sanPhamId",
                        column: x => x.sanPhamId,
                        principalTable: "san_pham",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_san_pham_bien_the_mauId",
                table: "san_pham_bien_the",
                column: "mauId");

            migrationBuilder.CreateIndex(
                name: "ux_san_pham_mau_sanPhamId_ten",
                table: "san_pham_mau",
                columns: new[] { "sanPhamId", "ten" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_san_pham_bien_the_san_pham_mau_mauId",
                table: "san_pham_bien_the",
                column: "mauId",
                principalTable: "san_pham_mau",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_san_pham_bien_the_san_pham_mau_mauId",
                table: "san_pham_bien_the");

            migrationBuilder.DropTable(
                name: "san_pham_mau");

            migrationBuilder.DropIndex(
                name: "IX_san_pham_bien_the_mauId",
                table: "san_pham_bien_the");

            migrationBuilder.DropColumn(
                name: "mauId",
                table: "san_pham_bien_the");
        }
    }
}
