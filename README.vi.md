<div align="center">

# MEGA COOK

**Làm web, bìa, ảnh mà nhìn không ra mùi AI.<br>Bạn gật ý tưởng trước. Nó tự kiểm bài sau.**

![Claude Code](https://img.shields.io/badge/Claude_Code-1f3fbf)
![Codex](https://img.shields.io/badge/Codex-1f3fbf)
[![Version 1.2.1](https://img.shields.io/badge/version-1.2.1-d9361f)](CHANGELOG.md)

[English](README.md) · [Có gì mới](CHANGELOG.md)

<img src="docs/salt-page.jpg" alt="Trang web Muối Bà Sáu Lạc" width="100%">

<table><tr>
<td width="33%"><img src="docs/cover-bowls.jpg" alt="Bìa sách, con gà vẽ trên chồng chén"></td>
<td width="33%"><img src="docs/cover-people.jpg" alt="Bìa sách, người đội chén con gà"></td>
<td width="33%"><img src="docs/cover-rice.jpg" alt="Bìa sách, tên sách nằm trong đáy chảo cháy"></td>
</tr></table>

<sub>Làm bằng skill này cho khách hàng tưởng tượng.</sub>

</div>

## Được gì

💡 **Kể ý trước.** Nói ý bằng lời, rồi một bản phác. Bạn chưa gật thì chưa làm.

🖱️ **Thử thật.** Tự mở trang, bấm, gõ, ở cỡ máy tính và điện thoại.

🔒 **Không đụng chỗ khác.** Dặn "giữ nguyên" là nó so cũ với mới từng điểm ảnh.

🧠 **Nhớ gu.** "Nhớ là t ghét màu tím." Chỉ lưu trên máy bạn.

🧹 **Việc lớn vẫn gọn.** Tự chia ra nhiều chat, chỉ nói với bạn ở một chat, xong thì tự cất mấy chat kia. Nói "một chat thôi" là không chia.

## Cứ nói bình thường

> "Làm trang cho tiệm bánh"
>
> "Nhìn phèn quá"
>
> "Menu lag trên điện thoại"
>
> "Làm luôn" (khỏi hỏi)

## Cài

Cần Node, Python 3, Microsoft Edge và `playwright-core`. Có Codex thì tốt, không có cũng chạy.

```
npm install -g playwright-core
git clone https://github.com/zTadqa/mega-cook.git
cd mega-cook
python install.py
```

Cài vào Claude Code, Codex, Antigravity và Copilot, máy có cái nào thì vào cái đó. OpenCode đọc chung bản của Claude Code. Bản cũ được giữ lại, gõ `python install.py rollback` là quay về.

Cập nhật: `git pull` rồi chạy lại `python install.py`.

<details>
<summary><b>Thời gian, tốn bao nhiêu</b></summary>
<br>

Số từ bài thử nhỏ của tụi mình, tháng 12/2026, chỉ để tham khảo.

| Việc | Thời gian | Tốn |
|---|---|---|
| Bìa sách, từ ý tới file in | 18 phút | khoảng 2,5% hạn mức tuần của Codex |
| Trang web mới, Codex vẽ | 55 phút | khoảng 6,6% hạn mức tuần của Codex |
| Trang web mới, Claude vẽ | 70 phút | khoảng 0,8% hạn mức tuần của Claude |

Bảy việc sửa nhỏ, cùng một model: bản 11 đúng 7, bản 8.1 đúng 1.

</details>

<details>
<summary><b>Nhược điểm</b></summary>
<br>

- Làm trang mới chậm và nặng. Cần trang dùng tạm thì đừng dùng skill này.
- Claude vẽ một mình chưa đều tay bằng Codex.
- Mới thử trên Windows 11.
- Điện thoại thật, bàn phím thật, video và 3D vẫn cần bạn tự nhìn.

</details>

<sub>Repo để xem. Muốn cài, chép hay sửa thì hỏi chủ repo trước, xem [NOTICE.md](NOTICE.md).</sub>
