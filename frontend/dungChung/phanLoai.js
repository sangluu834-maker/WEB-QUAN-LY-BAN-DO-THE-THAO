import { thoatHtml } from './giaoDien.js';

const ANH_MAC_DINH = '/hinh-anh-san-pham/san-pham-placeholder.svg';

export function anhSanPham(duongDan) {
  return thoatHtml(duongDan || ANH_MAC_DINH);
}

// Nhãn "Màu: Đen · Size: L" cho giỏ hàng và đơn hàng. Sản phẩm cũ không có màu/size thì trả về chuỗi rỗng.
export function nhanPhanLoai({ mauSac, kichThuoc, maHex } = {}) {
  const phan = [];
  if (mauSac) {
    const cham = /^#[0-9A-Fa-f]{6}$/.test(maHex || '')
      ? `<span class="cham-mau-nho" style="background:${maHex}" aria-hidden="true"></span> ` : '';
    phan.push(`<span class="nhan-phan-loai">${cham}Màu: <strong>${thoatHtml(mauSac)}</strong></span>`);
  }
  if (kichThuoc) phan.push(`<span class="nhan-phan-loai">Size: <strong>${thoatHtml(kichThuoc)}</strong></span>`);
  return phan.join('');
}
