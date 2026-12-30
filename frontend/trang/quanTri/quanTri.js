import { api } from '../../dungChung/api.js';
import { dinhDangTienTe } from '../../dungChung/dinhDang.js';
import { TRANG_THAI_DON_HANG, NHAN_TRANG_THAI_DON_HANG } from '../../dungChung/hangSo.js';
import { hienThiThongBao, taoTheTrong, thoatHtml, xuLyLoi, layTaiKhoanDaLuu } from '../../dungChung/giaoDien.js';

document.addEventListener('DOMContentLoaded', async () => {
  const thongBao = document.querySelector('#thong-bao-quan-tri');
  const thongKeDonHang = document.querySelector('#thong-ke-don-hang');
  const thongKeKinhDoanh = document.querySelector('#thong-ke-kinh-doanh');
  const vungSanPham = document.querySelector('#san-pham-ban-chay');
  const vungSapHet = document.querySelector('#san-pham-sap-het');
  const formKhuyenMai = document.querySelector('#form-khuyen-mai');
  const vungKhuyenMai = document.querySelector('#danh-sach-khuyen-mai');
  const thongBaoKhuyenMai = document.querySelector('#thong-bao-khuyen-mai-quan-tri');
  if (layTaiKhoanDaLuu()?.vaiTro !== 'quan_tri') {
    location.href = '/dang-nhap?tro-lai=%2Fquan-tri';
    return;
  }
  const theSo = (nhan, giaTri) => `<article class="the"><span>${thoatHtml(nhan)}</span><strong>${thoatHtml(giaTri)}</strong></article>`;
  const hienTrong = (vung, thongDiep) => vung?.replaceChildren(taoTheTrong(thongDiep));

  try {
    const tongQuan = await api.get('/bao-cao/tong-quan');
    const theoTrangThai = tongQuan.theoTrangThai || [];
    const demTrangThai = (trangThai) => Number(theoTrangThai.find((muc) => muc.trangThai === trangThai)?.soLuong || 0);
    const tongDon = theoTrangThai.reduce((tong, muc) => tong + Number(muc.soLuong), 0);
    const sanPhamBanChay = tongQuan.sanPhamBanChay || [];
    const sanPhamSapHet = tongQuan.sanPhamSapHet || [];

    if (thongKeDonHang) {
      thongKeDonHang.innerHTML = [
        theSo('Tổng đơn hàng', tongDon),
        ...Object.values(TRANG_THAI_DON_HANG).map((trangThai) => theSo(NHAN_TRANG_THAI_DON_HANG[trangThai], demTrangThai(trangThai))),
      ].join('');
    }
    if (thongKeKinhDoanh) {
      thongKeKinhDoanh.innerHTML = [
        theSo('Doanh thu 30 ngày', dinhDangTienTe(tongQuan.doanhThu30Ngay || 0)),
        theSo('Đơn đã thanh toán (30 ngày)', Number(tongQuan.soDonDaThanhToan30Ngay || 0)),
        theSo('Sản phẩm đang bán', Number(tongQuan.soSanPhamDangBan || 0)),
        theSo('Sản phẩm sắp hết hàng', sanPhamSapHet.length),
      ].join('');
    }

    if (!sanPhamBanChay.length) {
      hienTrong(vungSanPham, 'Chưa có dữ liệu sản phẩm bán chạy.');
    } else if (vungSanPham) {
      vungSanPham.innerHTML = `<div class="bang-khung"><table><thead><tr><th>Sản phẩm</th><th>Đã bán</th></tr></thead><tbody>
        ${sanPhamBanChay.map((muc) => `<tr><td>${thoatHtml(muc.ten)}</td><td>${Number(muc.tongSoLuongBan)}</td></tr>`).join('')}
      </tbody></table></div>`;
    }

    if (!sanPhamSapHet.length) {
      hienTrong(vungSapHet, 'Không có sản phẩm nào sắp hết hàng.');
    } else if (vungSapHet) {
      vungSapHet.innerHTML = `<div class="bang-khung"><table><thead><tr><th>Sản phẩm</th><th>Tồn kho</th></tr></thead><tbody>
        ${sanPhamSapHet.map((muc) => `<tr><td>${thoatHtml(muc.ten)}</td><td>${Number(muc.soLuongTon)}</td></tr>`).join('')}
      </tbody></table></div>`;
    }
  } catch (loi) {
    xuLyLoi(thongBao, loi);
    hienTrong(thongKeDonHang, 'Không thể tải số liệu đơn hàng.');
    hienTrong(thongKeKinhDoanh, 'Không thể tải số liệu kinh doanh.');
    hienTrong(vungSanPham, 'Không thể tải sản phẩm bán chạy.');
    hienTrong(vungSapHet, 'Không thể tải sản phẩm sắp hết hàng.');
  }

  async function taiKhuyenMai() {
    const danhSach = await api.get('/khuyen-mai');
    if (!danhSach.length) {
      vungKhuyenMai.replaceChildren(taoTheTrong('Chưa có mã khuyến mãi.'));
      return;
    }
    vungKhuyenMai.innerHTML = `<div class="bang-khung"><table><thead><tr><th>Mã</th><th>Giảm</th><th>Bắt đầu</th><th>Kết thúc</th><th></th></tr></thead><tbody>
      ${danhSach.map((muc) => `<tr>
        <td>${thoatHtml(muc.ma)}</td><td>${Number(muc.phanTramGiam)}%</td>
        <td>${thoatHtml(muc.ngayBatDau)}</td><td>${thoatHtml(muc.ngayKetThuc)}</td>
        <td><button class="nut nut-nguy-hiem nut-nho nut-xoa-khuyen-mai" data-id="${Number(muc.id)}" type="button">Xóa</button></td>
      </tr>`).join('')}
    </tbody></table></div>`;
    vungKhuyenMai.querySelectorAll('.nut-xoa-khuyen-mai').forEach((nut) => nut.addEventListener('click', async () => {
      if (!window.confirm('Xóa mã khuyến mãi này?')) return;
      try {
        await api.del(`/khuyen-mai/${nut.dataset.id}`);
        await taiKhuyenMai();
      } catch (loi) { xuLyLoi(thongBaoKhuyenMai, loi); }
    }));
  }

  formKhuyenMai.addEventListener('submit', async (suKien) => {
    suKien.preventDefault();
    const duLieu = Object.fromEntries(new FormData(formKhuyenMai).entries());
    duLieu.ma = duLieu.ma.trim().toUpperCase();
    duLieu.phanTramGiam = Number(duLieu.phanTramGiam);
    try {
      await api.post('/khuyen-mai', duLieu);
      formKhuyenMai.reset();
      hienThiThongBao(thongBaoKhuyenMai, 'Tạo mã khuyến mãi thành công.');
      await taiKhuyenMai();
    } catch (loi) { xuLyLoi(thongBaoKhuyenMai, loi); }
  });
  taiKhuyenMai().catch((loi) => xuLyLoi(thongBaoKhuyenMai, loi));
});
