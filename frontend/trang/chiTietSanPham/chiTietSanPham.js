import { api } from '../../dungChung/api.js';
import { dinhDangNgay } from '../../dungChung/dinhDang.js';
import { hienThiThongBao, taoTheTrong, themVaoGio, thoatHtml, xuLyLoi } from '../../dungChung/giaoDien.js';
import { ghiNhanSanPhamVuaXem, layIdsVuaXem, taiSanPhamTheoIds } from '../../dungChung/tienIchMuaSam.js';
import { taoTheSanPham, taoNhomTuongTacSanPham } from '../../thanhPhan/thanhPhanTheSanPham.js';

document.addEventListener('DOMContentLoaded', async () => {
  const id = Number(location.pathname.split('/').filter(Boolean).pop() || new URLSearchParams(location.search).get('id'));
  const vungChiTiet = document.querySelector('#chi-tiet-san-pham');
  const vungDanhGia = document.querySelector('#danh-sach-danh-gia');
  const khuVucGoiY = document.querySelector('#khu-vuc-goi-y');
  const danhSachGoiY = document.querySelector('#danh-sach-goi-y');
  const thongBaoGoiY = document.querySelector('#thong-bao-goi-y');
  const khuVucVuaXem = document.querySelector('#khu-vuc-vua-xem');
  const danhSachVuaXem = document.querySelector('#danh-sach-vua-xem');
  const thongBaoVuaXem = document.querySelector('#thong-bao-vua-xem');
  const formDanhGia = document.querySelector('#form-danh-gia');
  const thongBao = document.querySelector('#thong-bao-chi-tiet');
  if (!Number.isInteger(id) || id < 1) {
    hienThiThongBao(thongBao, 'Đường dẫn sản phẩm không hợp lệ.', 'loi');
    return;
  }

  async function taiDanhGia() {
    const danhGia = await api.get(`/danh-gia/san-pham/${id}`);
    if (!danhGia.length) {
      vungDanhGia.replaceChildren(taoTheTrong('Sản phẩm chưa có đánh giá.'));
      return;
    }
    vungDanhGia.innerHTML = danhGia.map((muc) => `
      <article class="the khung-noi-dung">
        <strong>${thoatHtml(muc.hoTen || 'Khách hàng')} · ${'★'.repeat(Number(muc.soSao))}</strong>
        <p>${thoatHtml(muc.noiDung || 'Không có nhận xét.')}</p>
        <small>${thoatHtml(dinhDangNgay(muc.ngayTao))}</small>
      </article>
    `).join('');
  }

  try {
    const sanPham = await api.get(`/san-pham/${id}`);
    const bienThes = sanPham.bienThes || [];
    const anhMacDinh = sanPham.hinhAnh || '/hinh-anh-san-pham/san-pham-placeholder.svg';
    // Chỉ hiện các màu có biến thể đang bán. Sản phẩm cũ chưa có màu giữ cách chọn cũ và ảnh hiện tại.
    const mauSacs = (sanPham.mauSacs || []).filter((mau) => bienThes.some((bienThe) => bienThe.mauId === mau.id));
    const coChonMau = mauSacs.length > 0;
    const bienTheCuaMau = (mauId) => bienThes.filter((bienThe) => bienThe.mauId === mauId);
    const conHang = (danhSach) => danhSach.some((bienThe) => Number(bienThe.soLuongTon) > 0);
    const oMau = (mau) => {
      const hetHang = !conHang(bienTheCuaMau(mau.id));
      const mauHex = /^#[0-9A-Fa-f]{6}$/.test(mau.maHex || '') ? mau.maHex : '';
      const noiDung = mau.hinhAnh
        ? `<img src="${thoatHtml(mau.hinhAnh)}" alt="" loading="lazy">`
        : mauHex ? `<span class="cham-mau" style="background:${mauHex}"></span>` : `<span>${thoatHtml(mau.ten)}</span>`;
      return `<button type="button" class="o-mau${hetHang ? ' het-hang' : ''}" data-mau-id="${Number(mau.id)}"
        aria-pressed="false" title="${thoatHtml(mau.ten)}${hetHang ? ' (hết hàng)' : ''}" aria-label="Màu ${thoatHtml(mau.ten)}">${noiDung}</button>`;
    };
    document.title = `${sanPham.ten} | SportShop`;
    vungChiTiet.innerHTML = `
      <img id="anh-chinh-san-pham" src="${thoatHtml(anhMacDinh)}" alt="${thoatHtml(sanPham.ten)}">
      <div>
        <p class="mo-ta">${thoatHtml(sanPham.tenDanhMuc || 'Đồ thể thao')}</p>
        <h1>${thoatHtml(sanPham.ten)}</h1>
        <p>${thoatHtml([sanPham.thuongHieu, sanPham.monTheThao].filter(Boolean).join(' · '))}</p>
        <p class="gia-lon">${new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(sanPham.gia)}</p>
        <p>${thoatHtml(sanPham.moTa || 'Sản phẩm thể thao chất lượng cao.')}</p>
        ${coChonMau ? `
          <div class="chon-phan-loai">
            <p class="tieu-de-phan-loai">Màu: <strong id="ten-mau-chon"></strong></p>
            <div class="danh-sach-mau" role="group" aria-label="Chọn màu">${mauSacs.map(oMau).join('')}</div>
          </div>
          <div class="chon-phan-loai" id="nhom-chon-size" hidden>
            <p class="tieu-de-phan-loai">Size</p>
            <div class="danh-sach-size" id="danh-sach-size" role="group" aria-label="Chọn size"></div>
          </div>`
        : bienThes.length > 1 ? `<label class="truong">Size / màu / SKU
          <select id="bien-the-mua">${bienThes.map((bienThe) => `<option value="${Number(bienThe.id)}" ${Number(bienThe.soLuongTon) < 1 ? 'disabled' : ''}>
            ${thoatHtml([bienThe.kichThuoc, bienThe.mauSac, bienThe.sku].filter(Boolean).join(' · '))} — tồn ${Number(bienThe.soLuongTon)}
          </option>`).join('')}</select>
        </label>` : ''}
        <p id="ton-kho-bien-the"></p>
        <label class="truong">Số lượng
          <input id="so-luong-mua" type="number" min="1" value="1">
        </label>
        <button id="nut-them-gio" class="nut" type="button">Thêm vào giỏ hàng</button>
      </div>
    `;
    vungChiTiet.querySelector('div').append(taoNhomTuongTacSanPham(sanPham));
    try {
      ghiNhanSanPhamVuaXem(sanPham.id);
    } catch (loi) {
      hienThiThongBao(thongBao, loi.message || 'Không thể lưu lịch sử xem sản phẩm.', 'loi');
    }

    const anhChinh = document.querySelector('#anh-chinh-san-pham');
    const selectBienThe = document.querySelector('#bien-the-mua');
    const inputSoLuong = document.querySelector('#so-luong-mua');
    const nutThemGio = document.querySelector('#nut-them-gio');
    const vungTonKho = document.querySelector('#ton-kho-bien-the');
    let mauDangChon = null;
    let bienTheDangChon = null;

    function hienThiBienThe(bienThe, goiY) {
      const tonKho = Number(bienThe?.soLuongTon || 0);
      vungTonKho.textContent = bienThe
        ? `${bienThe.sku}${bienThe.kichThuoc || bienThe.mauSac ? ` · ${[bienThe.kichThuoc, bienThe.mauSac].filter(Boolean).join(' / ')}` : ''} · Tồn kho: ${tonKho}`
        : goiY;
      inputSoLuong.max = String(Math.max(1, tonKho));
      inputSoLuong.value = '1';
      nutThemGio.disabled = sanPham.trangThai !== 'dang_ban' || tonKho < 1 || !bienThe;
    }

    function capNhatBienThe() {
      const bienThe = bienThes.find((item) => item.id === Number(selectBienThe?.value)) || bienThes[0];
      bienTheDangChon = bienThe || null;
      hienThiBienThe(bienThe, 'Sản phẩm chưa có biến thể để bán.');
    }

    function chonSize(bienThe) {
      bienTheDangChon = bienThe;
      document.querySelectorAll('#danh-sach-size .o-size').forEach((nut) => {
        nut.setAttribute('aria-pressed', String(Number(nut.dataset.bienTheId) === bienThe?.id));
      });
      hienThiBienThe(bienThe, 'Vui lòng chọn size.');
    }

    function chonMau(mau) {
      mauDangChon = mau;
      anhChinh.src = mau.hinhAnh || anhMacDinh;
      anhChinh.alt = `${sanPham.ten} - ${mau.ten}`;
      document.querySelector('#ten-mau-chon').textContent = mau.ten;
      document.querySelectorAll('.danh-sach-mau .o-mau').forEach((nut) => {
        nut.setAttribute('aria-pressed', String(Number(nut.dataset.mauId) === mau.id));
      });
      const url = new URL(location.href);
      url.searchParams.set('mau', String(mau.id));
      history.replaceState(null, '', url);

      const cacBienThe = bienTheCuaMau(mau.id);
      const coSize = cacBienThe.some((bienThe) => bienThe.kichThuoc);
      const nhomSize = document.querySelector('#nhom-chon-size');
      const vungSize = document.querySelector('#danh-sach-size');
      nhomSize.hidden = !coSize;
      vungSize.innerHTML = coSize ? cacBienThe.map((bienThe) => {
        const het = Number(bienThe.soLuongTon) < 1;
        return `<button type="button" class="o-size" data-bien-the-id="${Number(bienThe.id)}" aria-pressed="false"
          ${het ? 'disabled title="Hết hàng"' : ''}>${thoatHtml(bienThe.kichThuoc || 'Mặc định')}</button>`;
      }).join('') : '';
      vungSize.querySelectorAll('.o-size').forEach((nut) => nut.addEventListener('click', () => {
        chonSize(cacBienThe.find((bienThe) => bienThe.id === Number(nut.dataset.bienTheId)));
      }));
      const giuSize = bienTheDangChon && cacBienThe.find((bienThe) => bienThe.kichThuoc === bienTheDangChon.kichThuoc
        && Number(bienThe.soLuongTon) > 0);
      const conHangTheoMau = cacBienThe.filter((bienThe) => Number(bienThe.soLuongTon) > 0);
      chonSize(giuSize || (conHangTheoMau.length === 1 || !coSize ? conHangTheoMau[0] || cacBienThe[0] : null));
    }

    if (coChonMau) {
      // Tải trước ảnh các màu để đổi ảnh không bị nháy.
      mauSacs.filter((mau) => mau.hinhAnh).forEach((mau) => { new Image().src = mau.hinhAnh; });
      document.querySelectorAll('.danh-sach-mau .o-mau').forEach((nut) => nut.addEventListener('click', () => {
        chonMau(mauSacs.find((mau) => mau.id === Number(nut.dataset.mauId)));
      }));
      const mauTuUrl = Number(new URLSearchParams(location.search).get('mau'));
      chonMau(mauSacs.find((mau) => mau.id === mauTuUrl)
        || mauSacs.find((mau) => conHang(bienTheCuaMau(mau.id)))
        || mauSacs[0]);
    } else {
      selectBienThe?.addEventListener('change', capNhatBienThe);
      capNhatBienThe();
    }
    nutThemGio.addEventListener('click', async () => {
      try {
        const bienTheId = bienTheDangChon?.id;
        if (!bienTheId) throw new Error(coChonMau ? 'Vui lòng chọn size còn hàng.' : 'Vui lòng chọn biến thể còn hàng.');
        await themVaoGio(id, inputSoLuong.value, bienTheId);
      } catch (loi) {
        xuLyLoi(thongBao, loi);
      }
    });

    async function taiGoiY() {
      const truyVan = new URLSearchParams({ trang: '1', soLuongMoiTrang: '8' });
      if (sanPham.danhMucId) truyVan.set('danhMucId', String(sanPham.danhMucId));
      if (sanPham.monTheThao) truyVan.set('monTheThao', sanPham.monTheThao);
      let ketQua = await api.get(`/san-pham?${truyVan.toString()}`);
      let goiY = ketQua.danhSach.filter((muc) => muc.id !== sanPham.id && muc.trangThai === 'dang_ban');
      if (!goiY.length && sanPham.monTheThao) {
        const theoMon = new URLSearchParams({ trang: '1', soLuongMoiTrang: '8', monTheThao: sanPham.monTheThao });
        ketQua = await api.get(`/san-pham?${theoMon.toString()}`);
        goiY = ketQua.danhSach.filter((muc) => muc.id !== sanPham.id && muc.trangThai === 'dang_ban');
      }
      if (!goiY.length) {
        ketQua = await api.get('/san-pham?trang=1&soLuongMoiTrang=8');
        goiY = ketQua.danhSach.filter((muc) => muc.id !== sanPham.id && muc.trangThai === 'dang_ban');
      }
      khuVucGoiY.hidden = !goiY.length;
      danhSachGoiY.replaceChildren(...goiY.slice(0, 4).map((muc) => taoTheSanPham(muc, (sanPhamGoiY, bienTheId) =>
        themVaoGio(sanPhamGoiY.id, 1, bienTheId).catch((loi) => xuLyLoi(thongBaoGoiY, loi)))));
    }

    async function taiVuaXem() {
      const ids = layIdsVuaXem().filter((sanPhamId) => sanPhamId !== sanPham.id).slice(0, 4);
      khuVucVuaXem.hidden = !ids.length;
      if (!ids.length) return;
      const ketQua = await taiSanPhamTheoIds(ids);
      danhSachVuaXem.replaceChildren(...(ketQua.danhSach.length
        ? ketQua.danhSach.map((muc) => taoTheSanPham(muc, (sanPhamVuaXem, bienTheId) =>
          themVaoGio(sanPhamVuaXem.id, 1, bienTheId).catch((loi) => xuLyLoi(thongBaoVuaXem, loi))))
        : [taoTheTrong('Không có sản phẩm vừa xem khả dụng.')] ));
      if (ketQua.soSanPhamLoi) {
        hienThiThongBao(thongBaoVuaXem, `Không tải được ${ketQua.soSanPhamLoi} sản phẩm vừa xem.`, 'loi');
      }
    }

    taiGoiY().catch((loi) => {
      xuLyLoi(thongBaoGoiY, loi);
      khuVucGoiY.hidden = false;
      danhSachGoiY.replaceChildren(taoTheTrong('Không thể tải gợi ý sản phẩm.'));
    });
    taiVuaXem().catch((loi) => {
      xuLyLoi(thongBaoVuaXem, loi);
      khuVucVuaXem.hidden = false;
      danhSachVuaXem.replaceChildren(taoTheTrong('Không thể tải lịch sử xem.'));
    });
  } catch (loi) {
    xuLyLoi(thongBao, loi);
    vungChiTiet.replaceChildren(taoTheTrong('Không thể tải thông tin sản phẩm.'));
    return;
  }

  try {
    await taiDanhGia();
  } catch (loi) {
    xuLyLoi(thongBao, loi);
    vungDanhGia.replaceChildren(taoTheTrong('Không thể tải đánh giá sản phẩm.'));
  }

  formDanhGia.addEventListener('submit', async (suKien) => {
    suKien.preventDefault();
    const duLieu = new FormData(formDanhGia);
    try {
      await api.post('/danh-gia', {
        sanPhamId: id,
        soSao: Number(duLieu.get('soSao')),
        noiDung: duLieu.get('noiDung'),
      });
      formDanhGia.reset();
      hienThiThongBao(thongBao, 'Cảm ơn bạn đã đánh giá sản phẩm.');
      await taiDanhGia();
    } catch (loi) {
      xuLyLoi(thongBao, loi);
    }
  });
});
