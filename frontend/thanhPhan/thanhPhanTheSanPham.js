// Thanh phan giao dien dung chung: the hien thi 1 san pham (dung trong danh sach, trang chu...)
import { dinhDangTienTe } from '../dungChung/dinhDang.js';
import { thoatHtml } from '../dungChung/giaoDien.js';
import {
  doiTrangThaiSoSanh,  
  doiTrangThaiYeuThich,
  laSanPhamDangSoSanh,
  laSanPhamYeuThich,
} from '../dungChung/tienIchMuaSam.js';

const ANH_MAC_DINH = '/hinh-anh-san-pham/san-pham-placeholder.svg';
const laMaHex = (giaTri) => /^#[0-9A-Fa-f]{6}$/.test(giaTri || '');

// Màu hiện trên thẻ: chỉ những màu có biến thể đang bán (giống trang chi tiết).
export function layMauCoBan(sanPham) {
  const bienThes = sanPham.bienThes || [];
  return (sanPham.mauSacs || [])
    .filter((mau) => bienThes.some((bienThe) => bienThe.mauId === mau.id))
    .map((mau) => ({
      ...mau,
      conHang: bienThes.some((bienThe) => bienThe.mauId === mau.id && Number(bienThe.soLuongTon) > 0),
    }));
}

// Nhãn trên ảnh: "Mới" khi sản phẩm vừa thêm trong SO_NGAY_SAN_PHAM_MOI ngày;
// "Giảm giá" chỉ khi dữ liệu có giá gốc lớn hơn giá bán (hiện API chưa trả trường này).
const SO_NGAY_SAN_PHAM_MOI = 30;
export function layNhanSanPham(sanPham) {
  const nhan = [];
  const giaGoc = Number(sanPham.giaGoc ?? sanPham.giaCu);
  const gia = Number(sanPham.gia);
  if (giaGoc > gia && gia > 0) nhan.push({ loai: 'giam-gia', chu: `Giảm ${Math.round((1 - gia / giaGoc) * 100)}%` });
  const ngayTao = Date.parse(sanPham.ngayTao || '');
  if (Number.isFinite(ngayTao) && Date.now() - ngayTao < SO_NGAY_SAN_PHAM_MOI * 86400000) nhan.push({ loai: 'moi', chu: 'Mới' });
  if (Number(sanPham.soLuongTon) < 1) nhan.push({ loai: 'het', chu: 'Hết hàng' });
  return nhan;
}

export function taoTheSanPham(sanPham, khiBamThemVaoGio) {
  const variants = sanPham.bienThes || [];
  const stock = Number(sanPham.soLuongTon);
  const quickAddVariant = variants.length === 1 ? variants[0] : null;
  const mauSacs = layMauCoBan(sanPham);
  const anhGoc = sanPham.hinhAnh || ANH_MAC_DINH;
  const duongDan = `/san-pham/${Number(sanPham.id)}`;
  const nhanSanPham = layNhanSanPham(sanPham);
  const giaGoc = Number(sanPham.giaGoc ?? sanPham.giaCu) || 0;
  const the = document.createElement('div');
  the.className = 'the-san-pham';
  const chamMau = (mau) => {
    // Ưu tiên mã màu; màu chưa có mã thì dùng ảnh nhỏ của màu; không có cả hai thì hiện chữ viết tắt.
    const nen = laMaHex(mau.maHex)
      ? `background:${mau.maHex}`
      : mau.hinhAnh ? `background-image:url(&quot;${thoatHtml(encodeURI(mau.hinhAnh))}&quot;)` : '';
    return `<button type="button" class="cham-mau-the${mau.conHang ? '' : ' het-hang'}${nen ? '' : ' chu'}" data-mau-id="${Number(mau.id)}"
      aria-pressed="false" title="${thoatHtml(mau.ten)}${mau.conHang ? '' : ' (hết hàng)'}" aria-label="Xem màu ${thoatHtml(mau.ten)}"
      ${nen ? `style="${nen}"` : ''}>${nen ? '' : thoatHtml(mau.ten.slice(0, 2))}</button>`;
  };
  the.innerHTML = `
    <a class="anh-san-pham" href="${duongDan}">
      <img src="${thoatHtml(anhGoc)}" alt="${thoatHtml(sanPham.ten)}" loading="lazy" />
      ${nhanSanPham.length ? `<span class="nhan-the-san-pham">${nhanSanPham
        .map((nhan) => `<span class="nhan-the nhan-${nhan.loai}">${thoatHtml(nhan.chu)}</span>`).join('')}</span>` : ''}
    </a>
    ${mauSacs.length ? `<div class="mau-tren-the" role="group" aria-label="Màu của ${thoatHtml(sanPham.ten)}">
      ${mauSacs.slice(0, 6).map(chamMau).join('')}
      ${mauSacs.length > 6 ? `<a class="them-mau" href="${duongDan}">+${mauSacs.length - 6}</a>` : ''}
      <span class="ten-mau-the" aria-live="polite">${mauSacs.length} màu</span>
    </div>` : ''}
    <h3><a href="${duongDan}">${thoatHtml(sanPham.ten)}</a></h3>
    ${sanPham.tenDanhMuc ? `<p class="nhan-danh-muc">${thoatHtml(sanPham.tenDanhMuc)}</p>` : ''}
    ${[sanPham.thuongHieu, sanPham.monTheThao].filter(Boolean).length
      ? `<p class="mo-ta">${thoatHtml([sanPham.thuongHieu, sanPham.monTheThao].filter(Boolean).join(' · '))}</p>` : ''}
    <p class="gia-the">${dinhDangTienTe(sanPham.gia)}${giaGoc > Number(sanPham.gia)
      ? ` <s class="gia-goc">${dinhDangTienTe(giaGoc)}</s>` : ''}</p>
    <button class="nut nut-mua" type="button" ${stock < 1 ? 'disabled' : ''}>
      ${stock < 1 ? 'Hết hàng' : quickAddVariant ? 'Thêm vào giỏ' : 'Chọn phân loại'}
    </button>
  `;

  if (mauSacs.length) {
    const anh = the.querySelector('.anh-san-pham img');
    const tenMau = the.querySelector('.ten-mau-the');
    const lienKet = the.querySelectorAll(`a[href="${duongDan}"]`);
    let mauDaChon = null;
    const hienMau = (mau) => {
      anh.src = mau?.hinhAnh || anhGoc;
      anh.alt = mau ? `${sanPham.ten} - ${mau.ten}` : sanPham.ten;
      const hienThi = mau || mauDaChon;
      tenMau.textContent = hienThi ? hienThi.ten : `${mauSacs.length} màu`;
    };
    let daTaiTruoc = false;
    const taiTruocAnh = () => {
      if (daTaiTruoc) return;
      daTaiTruoc = true;
      mauSacs.filter((mau) => mau.hinhAnh).forEach((mau) => { new Image().src = mau.hinhAnh; });
    };
    the.querySelectorAll('.cham-mau-the').forEach((nut) => {
      const mau = mauSacs.find((muc) => muc.id === Number(nut.dataset.mauId));
      // Rê chuột: xem tạm ảnh màu. Bấm (cả trên điện thoại): chọn màu, giữ ảnh và mở trang chi tiết đúng màu đó.
      nut.addEventListener('pointerenter', (suKien) => { if (suKien.pointerType === 'mouse') { taiTruocAnh(); hienMau(mau); } });
      nut.addEventListener('pointerleave', (suKien) => { if (suKien.pointerType === 'mouse') hienMau(mauDaChon); });
      nut.addEventListener('focus', () => { taiTruocAnh(); hienMau(mau); });
      nut.addEventListener('blur', () => hienMau(mauDaChon));
      nut.addEventListener('click', () => {
        mauDaChon = mau;
        the.querySelectorAll('.cham-mau-the').forEach((khac) => khac.setAttribute('aria-pressed', String(khac === nut)));
        lienKet.forEach((a) => { a.href = `${duongDan}?mau=${Number(mau.id)}`; });
        hienMau(mau);
      });
    });
  }

  the.querySelector('.nut-mua').addEventListener('click', () => {
    if (stock < 1) return;
    if (quickAddVariant) khiBamThemVaoGio?.(sanPham, quickAddVariant.id);
    else location.href = the.querySelector('.anh-san-pham').getAttribute('href');
  });
  the.append(taoNhomTuongTacSanPham(sanPham));
  return the;
}

export function taoNhomTuongTacSanPham(sanPham) {
  const nhom = document.createElement('div');
  nhom.className = 'tuong-tac-san-pham';
  const nutYeuThich = document.createElement('button');
  const nutSoSanh = document.createElement('button');
  const trangThai = document.createElement('span');

  for (const nut of [nutYeuThich, nutSoSanh]) {
    nut.type = 'button';
    nut.className = 'nut nut-phu nut-nho';
  }
  trangThai.className = 'trang-thai-tuong-tac';
  trangThai.setAttribute('role', 'status');
  trangThai.setAttribute('aria-live', 'polite');

  function capNhatNut() {
    const yeuThich = laSanPhamYeuThich(sanPham.id);
    const dangSoSanh = laSanPhamDangSoSanh(sanPham.id);
    nutYeuThich.textContent = yeuThich ? 'Đã yêu thích' : 'Yêu thích';
    nutYeuThich.setAttribute('aria-pressed', String(yeuThich));
    nutSoSanh.textContent = dangSoSanh ? 'Bỏ so sánh' : 'So sánh';
    nutSoSanh.setAttribute('aria-pressed', String(dangSoSanh));
  }

  nutYeuThich.addEventListener('click', () => {
    try {
      const yeuThich = doiTrangThaiYeuThich(sanPham.id);
      trangThai.textContent = yeuThich ? 'Đã thêm vào danh sách yêu thích.' : 'Đã bỏ khỏi danh sách yêu thích.';
      capNhatNut();
    } catch (loi) {
      trangThai.textContent = loi.message || 'Không thể cập nhật danh sách yêu thích.';
    }
  });
  nutSoSanh.addEventListener('click', () => {
    try {
      const ketQua = doiTrangThaiSoSanh(sanPham.id);
      trangThai.textContent = ketQua.quaGioiHan
        ? 'So sánh tối đa 4 sản phẩm. Hãy bỏ bớt một sản phẩm trước.'
        : ketQua.dangSoSanh
          ? 'Đã thêm vào danh sách so sánh.'
          : 'Đã bỏ khỏi danh sách so sánh.';
      capNhatNut();
    } catch (loi) {
      trangThai.textContent = loi.message || 'Không thể cập nhật danh sách so sánh.';
    }
  });

  nhom.append(nutYeuThich, nutSoSanh, trangThai);
  capNhatNut();
  return nhom;
}
