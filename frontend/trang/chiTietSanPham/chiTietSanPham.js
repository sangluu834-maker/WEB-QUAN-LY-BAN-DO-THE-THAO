import { api } from '../../dungChung/api.js';
import { dinhDangNgay } from '../../dungChung/dinhDang.js';
import { hienThiThongBao, taoTheTrong, themVaoGio, thoatHtml, xuLyLoi } from '../../dungChung/giaoDien.js';
import { ghiNhanSanPhamVuaXem, layIdsVuaXem, taiSanPhamTheoIds } from '../../dungChung/tienIchMuaSam.js';
import { layNhanSanPham, taoTheSanPham, taoNhomTuongTacSanPham } from '../../thanhPhan/thanhPhanTheSanPham.js';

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
    // Danh sách size của các biến thể có màu, xếp theo thứ tự size quen thuộc.
    const THU_TU_SIZE = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', 'XXXL', '3XL', '4XL'];
    const viTriSize = (size) => {
      const viTri = THU_TU_SIZE.indexOf(String(size).toUpperCase());
      return viTri < 0 ? (Number.isFinite(Number(size)) ? 100 + Number(size) : 1000) : viTri;
    };
    const cacSize = [...new Set(bienThes.filter((bienThe) => bienThe.mauId && bienThe.kichThuoc).map((bienThe) => bienThe.kichThuoc))]
      .sort((x, y) => viTriSize(x) - viTriSize(y) || String(x).localeCompare(String(y), 'vi'));
    const coSize = coChonMau && cacSize.length > 0;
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
      <div class="khung-anh-chi-tiet">
        <img id="anh-chinh-san-pham" src="${thoatHtml(anhMacDinh)}" alt="${thoatHtml(sanPham.ten)}">
        ${layNhanSanPham(sanPham).length ? `<span class="nhan-the-san-pham">${layNhanSanPham(sanPham)
          .map((nhan) => `<span class="nhan-the nhan-${nhan.loai}">${thoatHtml(nhan.chu)}</span>`).join('')}</span>` : ''}
      </div>
      <div class="thong-tin-chi-tiet">
        <p class="nhan-nho">${thoatHtml(sanPham.tenDanhMuc || 'Đồ thể thao')}</p>
        <h1>${thoatHtml(sanPham.ten)}</h1>
        ${[sanPham.thuongHieu, sanPham.monTheThao].filter(Boolean).length
          ? `<p class="mo-ta">${thoatHtml([sanPham.thuongHieu, sanPham.monTheThao].filter(Boolean).join(' · '))}</p>` : ''}
        <p class="gia-lon">${new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(sanPham.gia)}</p>
        <p class="mo-ta-san-pham">${thoatHtml(sanPham.moTa || 'Sản phẩm thể thao chất lượng cao.')}</p>
        ${coChonMau ? `
          <div class="chon-phan-loai">
            <p class="tieu-de-phan-loai">Màu: <strong id="ten-mau-chon"></strong></p>
            <div class="danh-sach-mau" role="group" aria-label="Chọn màu">${mauSacs.map(oMau).join('')}</div>
          </div>
          ${coSize ? `<div class="chon-phan-loai" id="nhom-chon-size">
            <p class="tieu-de-phan-loai">Size: <strong id="ten-size-chon"></strong></p>
            <div class="danh-sach-size" id="danh-sach-size" role="group" aria-label="Chọn size">${cacSize.map((size) => `
              <button type="button" class="o-size" data-size="${thoatHtml(size)}" aria-pressed="false">${thoatHtml(size)}</button>`).join('')}
            </div>
          </div>` : ''}`
        : bienThes.length > 1 ? `<label class="truong">Size / màu / SKU
          <select id="bien-the-mua">${bienThes.map((bienThe) => `<option value="${Number(bienThe.id)}" ${Number(bienThe.soLuongTon) < 1 ? 'disabled' : ''}>
            ${thoatHtml([bienThe.kichThuoc, bienThe.mauSac, bienThe.sku].filter(Boolean).join(' · '))} — tồn ${Number(bienThe.soLuongTon)}
          </option>`).join('')}</select>
        </label>` : ''}
        <p id="ton-kho-bien-the"></p>
        <div class="hang-mua">
          <label class="truong truong-so-luong"><span class="nhan-so-luong">Số lượng</span>
            <input id="so-luong-mua" type="number" min="1" value="1">
          </label>
          <button id="nut-them-gio" class="nut nut-nhan nut-lon" type="button">Thêm vào giỏ hàng</button>
        </div>
        <ul class="cam-ket-chi-tiet">
          <li>Mỗi màu có ảnh riêng, xem đúng màu trước khi mua</li>
          <li>Size hết hàng theo màu được khóa sẵn</li>
          <li>Theo dõi trạng thái đơn trong mục Đơn hàng</li>
        </ul>
      </div>
    `;
    vungChiTiet.querySelector('.cam-ket-chi-tiet').before(taoNhomTuongTacSanPham(sanPham));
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
    let sizeDangChon = null;
    let bienTheDangChon = null;
    const nhacChon = document.createElement('p');
    nhacChon.className = 'nhac-chon';
    nhacChon.setAttribute('role', 'status');
    nutThemGio.after(nhacChon);

    function hienThiBienThe(bienThe, goiY) {
      const tonKho = Number(bienThe?.soLuongTon || 0);
      vungTonKho.textContent = bienThe
        ? `${bienThe.sku}${bienThe.kichThuoc || bienThe.mauSac ? ` · ${[bienThe.kichThuoc, bienThe.mauSac].filter(Boolean).join(' / ')}` : ''} · ${tonKho > 0 ? `Còn ${tonKho} sản phẩm` : 'Hết hàng'}`
        : goiY;
      inputSoLuong.max = String(Math.max(1, tonKho));
      if (Number(inputSoLuong.value) > tonKho && tonKho > 0) inputSoLuong.value = String(tonKho);
      nutThemGio.disabled = sanPham.trangThai !== 'dang_ban' || (bienThe && tonKho < 1) || (!coChonMau && !bienThe);
    }

    function capNhatBienThe() {
      const bienThe = bienThes.find((item) => item.id === Number(selectBienThe?.value)) || bienThes[0];
      bienTheDangChon = bienThe || null;
      hienThiBienThe(bienThe, 'Sản phẩm chưa có biến thể để bán.');
    }

    const timBienThe = (mau, size) => bienTheCuaMau(mau.id).find((bienThe) => !coSize || bienThe.kichThuoc === size);
    const conHangCap = (mau, size) => Number(timBienThe(mau, size)?.soLuongTon || 0) > 0;

    // Vẽ lại trạng thái màu/size sau mỗi lần chọn: size hết hàng theo màu đang chọn thì mờ và khóa.
    function veLaiLuaChon() {
      document.querySelectorAll('.danh-sach-mau .o-mau').forEach((nut) => {
        const mau = mauSacs.find((muc) => muc.id === Number(nut.dataset.mauId));
        const het = sizeDangChon ? !conHangCap(mau, sizeDangChon) : !conHang(bienTheCuaMau(mau.id));
        nut.classList.toggle('het-hang', het);
        nut.title = `${mau.ten}${het ? (sizeDangChon ? ` (hết size ${sizeDangChon})` : ' (hết hàng)') : ''}`;
        nut.setAttribute('aria-pressed', String(mau === mauDangChon));
      });
      document.querySelectorAll('#danh-sach-size .o-size').forEach((nut) => {
        const size = nut.dataset.size;
        const conHangSize = mauDangChon ? conHangCap(mauDangChon, size) : mauSacs.some((mau) => conHangCap(mau, size));
        nut.disabled = !conHangSize;
        nut.title = conHangSize ? '' : mauDangChon ? `Màu ${mauDangChon.ten} hết size ${size}` : 'Hết hàng';
        nut.setAttribute('aria-pressed', String(size === sizeDangChon));
      });
      document.querySelector('#ten-mau-chon').textContent = mauDangChon ? mauDangChon.ten : 'chưa chọn';
      const tenSize = document.querySelector('#ten-size-chon');
      if (tenSize) tenSize.textContent = sizeDangChon || 'chưa chọn';

      const thieu = [!mauDangChon && 'màu', coSize && !sizeDangChon && 'size'].filter(Boolean);
      bienTheDangChon = thieu.length ? null : timBienThe(mauDangChon, sizeDangChon) || null;
      hienThiBienThe(bienTheDangChon, thieu.length ? `Vui lòng chọn ${thieu.join(' và ')}.` : 'Phân loại này chưa có hàng.');
      nhacChon.textContent = '';
      document.querySelectorAll('.chon-phan-loai').forEach((nhom) => nhom.classList.remove('can-chon'));
    }

    function chonMau(mau) {
      mauDangChon = mau;
      anhChinh.src = mau.hinhAnh || anhMacDinh;
      anhChinh.alt = `${sanPham.ten} - ${mau.ten}`;
      const url = new URL(location.href);
      url.searchParams.set('mau', String(mau.id));
      history.replaceState(null, '', url);
      // Đổi sang màu không còn size đang chọn thì bỏ chọn size để khách chọn lại.
      if (sizeDangChon && !conHangCap(mau, sizeDangChon)) sizeDangChon = null;
      veLaiLuaChon();
    }

    if (coChonMau) {
      // Tải trước ảnh các màu để đổi ảnh không bị nháy.
      mauSacs.filter((mau) => mau.hinhAnh).forEach((mau) => { new Image().src = mau.hinhAnh; });
      document.querySelectorAll('.danh-sach-mau .o-mau').forEach((nut) => nut.addEventListener('click', () => {
        chonMau(mauSacs.find((mau) => mau.id === Number(nut.dataset.mauId)));
      }));
      document.querySelectorAll('#danh-sach-size .o-size').forEach((nut) => nut.addEventListener('click', () => {
        sizeDangChon = sizeDangChon === nut.dataset.size ? null : nut.dataset.size;
        veLaiLuaChon();
      }));
      // Chỉ chọn sẵn khi khách đã chọn màu ở thẻ sản phẩm (?mau=) hoặc sản phẩm chỉ có một màu / một size.
      if (cacSize.length === 1 && mauSacs.some((mau) => conHangCap(mau, cacSize[0]))) sizeDangChon = cacSize[0];
      const mauTuUrl = mauSacs.find((mau) => mau.id === Number(new URLSearchParams(location.search).get('mau')));
      const mauBanDau = mauTuUrl || (mauSacs.length === 1 ? mauSacs[0] : null);
      if (mauBanDau) chonMau(mauBanDau);
      else veLaiLuaChon();
    } else {
      selectBienThe?.addEventListener('change', capNhatBienThe);
      capNhatBienThe();
    }
    nutThemGio.addEventListener('click', async () => {
      try {
        if (coChonMau && !bienTheDangChon) {
          const thieu = [!mauDangChon && 'màu', coSize && !sizeDangChon && 'size'].filter(Boolean);
          nhacChon.textContent = `Vui lòng chọn ${thieu.join(' và ')} trước khi thêm vào giỏ.`;
          if (!mauDangChon) document.querySelector('.danh-sach-mau')?.closest('.chon-phan-loai')?.classList.add('can-chon');
          if (coSize && !sizeDangChon) document.querySelector('#nhom-chon-size')?.classList.add('can-chon');
          return;
        }
        const bienTheId = bienTheDangChon?.id;
        if (!bienTheId) throw new Error('Vui lòng chọn biến thể còn hàng.');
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
