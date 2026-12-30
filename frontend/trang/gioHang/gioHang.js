import { api } from '../../dungChung/api.js';
import { dinhDangTienTe } from '../../dungChung/dinhDang.js';
import { hienThiThongBao, taoTheTrong, thoatHtml, xuLyLoi, yeuCauDangNhap } from '../../dungChung/giaoDien.js';
import { anhSanPham, nhanPhanLoai } from '../../dungChung/phanLoai.js';

document.addEventListener('DOMContentLoaded', async () => {
  const vung = document.querySelector('#noi-dung-gio-hang');
  const thongBao = document.querySelector('#thong-bao-gio-hang');
  if (!yeuCauDangNhap()) return;

  async function taiGioHang() {  
    const gioHang = await api.get('/gio-hang');
    if (!gioHang.danhSach.length) {  
      vung.replaceChildren(taoTheTrong('Giỏ hàng đang trống. Hãy xem sản phẩm để bắt đầu mua sắm.'));
      return;
    }  
    const lienKet = (muc) => `/san-pham/${Number(muc.sanPhamId)}`;
    const tongSoLuong = gioHang.danhSach.reduce((tong, muc) => tong + Number(muc.soLuong), 0);
    vung.innerHTML = `
      <div class="bo-cuc-gio-hang"><div class="bang-khung"><table class="bang-gio-hang">
        <thead><tr><th>Sản phẩm</th><th>Đơn giá</th><th>Số lượng</th><th>Thành tiền</th><th></th></tr></thead>
        <tbody>${gioHang.danhSach.map((muc) => {
          const tonKho = Number(muc.tonKho);
          const vuotTon = Number(muc.soLuong) > tonKho;
          return `
          <tr data-chi-tiet-id="${Number(muc.chiTietId)}" data-ton-kho="${tonKho}" data-so-luong="${Number(muc.soLuong)}">
            <td data-nhan="Sản phẩm"><div class="o-san-pham-gio">
              <a href="${lienKet(muc)}"><img src="${anhSanPham(muc.hinhAnh)}" alt="${thoatHtml([muc.ten, muc.mauSac].filter(Boolean).join(' - '))}"></a>
              <div><a href="${lienKet(muc)}"><strong>${thoatHtml(muc.ten)}</strong></a>
                <div class="phan-loai-gio">${nhanPhanLoai(muc) || '<span class="nhan-phan-loai">Phân loại mặc định</span>'}</div>
                <small class="mo-ta">${thoatHtml(muc.sku || '')}${tonKho > 0 ? ` · Còn ${tonKho}` : ' · Hết hàng'}</small>
              </div></div></td>
            <td data-nhan="Đơn giá">${dinhDangTienTe(muc.gia)}</td>
            <td data-nhan="Số lượng"><div class="chon-so-luong">
              <button class="nut nut-phu nut-nho nut-giam" type="button" aria-label="Giảm số lượng" ${Number(muc.soLuong) <= 1 ? 'disabled' : ''}>−</button>
              <input class="so-luong-gio" type="number" min="1" max="${Math.max(1, Math.min(100, tonKho))}" value="${Number(muc.soLuong)}" inputmode="numeric" aria-label="Số lượng ${thoatHtml(muc.ten)}">
              <button class="nut nut-phu nut-nho nut-tang" type="button" aria-label="Tăng số lượng" ${Number(muc.soLuong) >= tonKho ? 'disabled' : ''}>+</button>
            </div>${vuotTon ? `<small class="loi-ton-kho">Chỉ còn ${tonKho}, hãy giảm số lượng.</small>` : ''}</td>
            <td data-nhan="Thành tiền">${dinhDangTienTe(Number(muc.gia) * Number(muc.soLuong))}</td>
            <td class="o-xoa"><button class="nut nut-nguy-hiem nut-nho nut-xoa" type="button">Xóa</button></td>
          </tr>`;
        }).join('')}</tbody>
      </table></div>
      <section class="khung-noi-dung tom-tat-gio" aria-label="Tóm tắt đơn hàng">
        <h2>Tóm tắt</h2>
        <p class="dong-tom-tat"><span>Số sản phẩm</span><span>${tongSoLuong}</span></p>
        <p class="dong-tom-tat dong-tong"><span>Tổng cộng:</span> <strong class="gia-lon">${dinhDangTienTe(gioHang.tongTien)}</strong></p>
        <p class="ghi-chu-tom-tat">Mã khuyến mãi nhập ở bước thanh toán.</p>
        ${gioHang.danhSach.some((muc) => Number(muc.soLuong) > Number(muc.tonKho))
          ? '<p class="loi-ton-kho">Có sản phẩm vượt tồn kho. Hãy giảm số lượng trước khi thanh toán.</p>'
          : '<a class="nut nut-nhan nut-lon" href="/thanh-toan">Tiếp tục thanh toán</a>'}
        <a class="lien-ket-mui-ten" href="/san-pham">Tiếp tục mua sắm <span aria-hidden="true">→</span></a>
      </section></div>`;

    // Đổi số lượng: kiểm tra tồn kho của đúng cặp size-màu trước khi gửi, máy chủ vẫn kiểm tra lại.
    async function doiSoLuong(dong, soLuong) {
      const tonKho = Number(dong.dataset.tonKho);
      const o = dong.querySelector('.so-luong-gio');
      if (!Number.isInteger(soLuong) || soLuong < 1) {
        hienThiThongBao(thongBao, 'Số lượng phải từ 1 trở lên.', 'loi');
        o.value = dong.dataset.soLuong;
        return;
      }
      // Đang vượt tồn (kho vừa giảm) mà khách giảm số lượng: đưa thẳng về mức còn lại.
      if (soLuong > tonKho && tonKho > 0 && soLuong < Number(dong.dataset.soLuong)) soLuong = tonKho;
      if (soLuong > tonKho) {
        hienThiThongBao(thongBao, `Phân loại này chỉ còn ${tonKho} sản phẩm.`, 'loi');
        o.value = String(Math.max(1, Math.min(tonKho, Number(dong.dataset.soLuong))));
        return;
      }
      if (soLuong > 100) {
        hienThiThongBao(thongBao, 'Mỗi lần mua tối đa 100 sản phẩm.', 'loi');
        o.value = dong.dataset.soLuong;
        return;
      }
      if (soLuong === Number(dong.dataset.soLuong)) return;
      try {
        await api.put(`/gio-hang/${dong.dataset.chiTietId}`, { soLuong });
        hienThiThongBao(thongBao, '');
        await taiGioHang();
      } catch (loi) {
        xuLyLoi(thongBao, loi);
        await taiGioHang();
      }
    }
    vung.querySelectorAll('tr[data-chi-tiet-id]').forEach((dong) => {
      const o = dong.querySelector('.so-luong-gio');
      dong.querySelector('.nut-giam').addEventListener('click', () => doiSoLuong(dong, Number(o.value) - 1));
      dong.querySelector('.nut-tang').addEventListener('click', () => doiSoLuong(dong, Number(o.value) + 1));
      o.addEventListener('change', () => doiSoLuong(dong, Number(o.value)));
    });
    vung.querySelectorAll('.nut-xoa').forEach((nut) => nut.addEventListener('click', async () => {
      const id = nut.closest('tr').dataset.chiTietId;
      try {
        await api.del(`/gio-hang/${id}`);
        await taiGioHang();
      } catch (loi) { xuLyLoi(thongBao, loi); }
    }));
  }

  try {
    await taiGioHang();
  } catch (loi) {
    xuLyLoi(thongBao, loi);
    vung.replaceChildren(taoTheTrong('Không thể tải giỏ hàng.'));
  }
});
