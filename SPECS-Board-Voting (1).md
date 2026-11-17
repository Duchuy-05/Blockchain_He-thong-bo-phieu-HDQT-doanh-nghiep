# SPECS — Website bỏ phiếu Hội đồng quản trị doanh nghiệp (Blockchain)

> **Trạng thái:** Bản đặc tả dự án v1.2 — cơ sở để triển khai, chưa phải đặc tả pháp lý cho hệ thống bầu cử doanh nghiệp thực tế.  
> **Cập nhật:** 17/11/2026  
> **Nguồn đầu vào:** Bản thiết kế hệ thống do chủ dự án cung cấp; bảng màu/typography FE; xác nhận React + Tailwind CSS.  
> **Phạm vi triển khai:** (A) biểu quyết nghị quyết với Không đồng ý / Đồng ý / Trắng, (B) bầu ứng viên HĐQT theo phiếu không dồn (mỗi cổ đông chọn tối đa số ghế, mỗi ứng viên được chọn nhận trọng số cổ phần tại snapshot). Không hỗ trợ bầu dồn phiếu. Đối với doanh nghiệp thực tế tại Việt Nam, cách bầu không dồn phải phù hợp Điều lệ/quy chế bầu cử (khoản 3 Điều 148 Luật Doanh nghiệp).

---

## 1. Mục tiêu và nguyên tắc

### 1.1. Mục tiêu

Xây dựng website phi tập trung (dApp) để cổ đông doanh nghiệp có thể:

- Kết nối ví Rabby Wallet để xem quyền biểu quyết.
- Xem các đề xuất/nghị quyết và trạng thái của chúng.
- Bỏ phiếu theo **trọng số cổ phần được chốt tại một block snapshot**.
- Xem số phiếu, tỷ lệ, quorum và kết quả công khai có thể đối chiếu với blockchain.
- Cho phép người được phân quyền tạo đề xuất, quản lý số cổ phần và vận hành cuộc biểu quyết.

### 1.2. Quy tắc kinh doanh cốt lõi

1. **Một cổ phần = một đơn vị trọng số biểu quyết** trong MVP; token đại diện cổ phần sử dụng `decimals() = 0`.
2. Không áp dụng “một ví = một phiếu” theo trọng số bằng nhau: ví có 1.000 quyền biểu quyết có trọng số 1.000, ví có 200 có trọng số 200.
3. Trọng số được xác định tại **snapshot trước khi mở bình chọn**, không phải `balanceOf()` thời điểm nhấn nút.
4. Mỗi **địa chỉ ví** chỉ có thể bỏ phiếu **một lần trên mỗi đề xuất**. Đây không tự động đảm bảo mỗi **cá nhân pháp lý** chỉ có một ví; quyền quản lý danh tính/KYC nằm ngoài MVP.
5. Trạng thái bỏ phiếu và kết quả được tính theo **dữ liệu trên blockchain**; không triển khai Express/PostgreSQL.
6. Phiếu trên blockchain **không ẩn danh theo địa chỉ ví**; thông tin ví và lựa chọn có thể truy vết qua giao dịch/event.
7. Chỉ cho **self-delegate** (`delegate(msg.sender)`) tại lớp ShareToken; không cho delegate tới địa chỉ khác. `balanceOf` không nhất thiết bằng `getVotes`.
8. Token được phép chuyển nhượng, nhưng số phiếu của cuộc bầu cố định theo snapshot trước thời điểm bắt đầu; giao dịch chuyển nhượng sau snapshot không thay đổi quyền phiếu của cuộc bầu đó.
9. Cuộc bầu ứng viên phải có số ghế, danh sách ứng viên và quy tắc hòa phiếu cố định trước khi bắt đầu. Không cộng gộp trọng số của những lựa chọn ứng viên để tính quorum; mỗi cổ đông tham gia chỉ được tính một lần.

### 1.3. Ngoài phạm vi MVP

- Bầu dồn phiếu (không hỗ trợ; bầu ứng viên theo phương thức không dồn nằm trong phạm vi triển khai).
- Ẩn danh lá phiếu bằng commit–reveal/zero-knowledge.
- KYC hoặc xác nhận quyền sở hữu cổ phần ngoài đời thực.
- Phân phối cổ tức, giao dịch chứng khoán, quản trị doanh nghiệp theo luật chuyên ngành.
- Thực thi nghị quyết tự động hoặc chuyển tiền/tài sản sau khi nghị quyết thông qua.

---

## 2. Công nghệ

| Lớp | Công nghệ | Vai trò |
|---|---|---|
| Frontend | **React + TypeScript + Vite** | Ứng dụng giao diện |
| Styling | **Tailwind CSS** | Layout, responsive, component styles, design tokens |
| Font | **Fraunces + Inter** | Heading, số liệu, nội dung |
| Routing | React Router | Điều hướng trang |
| State | Zustand | Trạng thái kết nối ví và UI |
| Web3 | ethers.js | Gọi contract và gửi giao dịch |
| Wallet | Rabby Wallet | Kết nối ví, ký giao dịch |
| Blockchain | Ethereum-compatible network | Chạy smart contract |
| Smart contracts | Solidity + OpenZeppelin | Token cổ phần, bỏ phiếu, phân quyền |
| Build/test/deploy | Hardhat | Chạy local chain, compile, test, deploy |
| Môi trường | Hardhat local → Sepolia testnet | Phát triển, trình diễn và kiểm thử |

> Chọn phiên bản tương thích nhau tại thời điểm khởi tạo dự án; không mặc định mọi ví dụ Hardhat/OpenZeppelin trong tài liệu cũ tương thích nguyên trạng với phiên bản mới nhất.

---

## 3. Kiến trúc tổng thể

```mermaid
flowchart TD
    U[Cổ đông / Secretary / Admin] --> FE[React + TypeScript + Tailwind]
    FE --> W[Rabby Wallet]
    FE --> RPC[ethers.js / RPC Provider]
    W --> RPC
    RPC --> ST[ShareToken.sol / ERC20Votes]
    RPC --> BV[BoardVoting.sol]
    BV --> ST
    BV --> EV[Blockchain Events]
```

### 3.1. Nguồn dữ liệu

- **On-chain:** số cổ phần token, quyền biểu quyết lịch sử, đề xuất, phiếu bầu, tổng kết, quyền quản trị, event.
- **Off-chain:** chỉ dùng các file giao diện và tài sản tĩnh (không có database hoặc API Express). Nội dung đề xuất MVP được lưu trên chain; tài liệu lớn là phạm vi mở rộng, không mặc định được lưu bền vững trên máy chủ.
- Không lưu private key/seed phrase trong frontend, backend, database hoặc log. Mọi giao dịch nhạy cảm được **ký qua ví của người dùng**.

### 3.2. Luồng chính

1. Người dùng mở website, kết nối ví Rabby Wallet và kiểm tra chain ID.
2. FE đọc token balance, voting power, role, danh sách đề xuất từ contract.
3. Admin phát hành token; cổ đông **self-delegate** trước block snapshot để hình thành quyền biểu quyết được ghi nhận.
4. Secretary tạo đề xuất với thời điểm snapshot/start/end và quorum hợp lệ.
5. Sau khi đạt block snapshot, cổ đông đủ quyền bỏ phiếu; Rabby Wallet yêu cầu xác nhận transaction.
6. FE chờ transaction được xác nhận rồi tải dữ liệu on-chain mới nhất.
7. Hết hạn: kiểm tra quorum và điều kiện thông qua, hiển thị kết quả.

---

## 4. Vai trò và phân quyền

| Chức năng | Visitor (chưa kết nối) | Shareholder | Secretary | Admin |
|---|:---:|:---:|:---:|:---:|
| Xem trang công khai / kết quả | ✅ | ✅ | ✅ | ✅ |
| Kết nối ví / xem dữ liệu của ví | — | ✅ | ✅ | ✅ |
| Delegate quyền biểu quyết của ví | — | ✅ | ✅ nếu sở hữu token | ✅ nếu sở hữu token |
| Bỏ phiếu nếu đủ snapshot votes | — | ✅ | ✅ | ✅ |
| Tạo đề xuất | — | — | ✅ | ✅ nếu có vai trò Secretary |
| Phát hành token (`issue`) | — | — | — | ✅ |
| Gán/thu hồi vai trò | — | — | — | ✅ |
| Xem danh sách phân bổ token | ✅* | ✅* | ✅* | ✅ |

`*` Dữ liệu token trên chain có thể công khai; việc ẩn tab quản trị trên FE chỉ phục vụ UX, **không** là bảo mật. Hạn chế quyền thao tác tại smart contract. `Shareholder` ở MVP là một **điều kiện về token/voting power**, không nhất thiết là `AccessControl` role được cấp riêng.

---

### 4.1. Phân quyền xử lý sự cố (đề xuất)

- Admin: tạo đề xuất, hủy trước/sau lúc bắt đầu, `pause`/`unpause`, quản lý cổ phần và cấp quyền Secretary.
- Secretary: tạo, sửa bản nháp, hủy cuộc bầu chưa bắt đầu; không hủy một cuộc bầu đang có hiệu lực.
- Shareholder: tự ủy quyền, xem/bỏ phiếu theo cổ phần tại snapshot; không có quyền quản trị.
- `pause` không xóa dữ liệu, không ngầm kéo dài deadline. Cần event cho mọi thay đổi hành chính.

---

## 5. Yêu cầu chức năng (Functional Requirements)

### FR-01 — Kết nối ví

- Kết nối/ngắt phiên UI với Rabby Wallet.
- Hiển thị địa chỉ đã rút gọn, network, số cổ phần, quyền biểu quyết hiện tại.
- Xử lý `accountsChanged`, `chainChanged`, người dùng từ chối yêu cầu trong Rabby Wallet, chưa cài Rabby Wallet và RPC lỗi.
- Khi sai mạng: chỉ rõ chain mong đợi và hỗ trợ yêu cầu chuyển mạng qua Rabby Wallet.

**Yêu cầu tích hợp Rabby Wallet:**

- Ưu tiên khám phá ví qua **EIP-6963** để chọn đúng Rabby Wallet khi trình duyệt cài nhiều ví EVM; chỉ dùng provider injected kiểu EIP-1193 sau khi xác minh đúng ví, tránh mặc định `window.ethereum` luôn là Rabby.
- Dùng `ethers.BrowserProvider` bọc EIP-1193 provider đã chọn; lấy signer để ký giao dịch trong Rabby Wallet. **Không quản lý khóa riêng/seed phrase** trên website.
- Hỗ trợ `eth_requestAccounts`, `eth_chainId`, `wallet_switchEthereumChain` (và `wallet_addEthereumChain` nếu mạng chưa được ví biết đến và được người dùng chấp thuận).
- Lắng nghe `accountsChanged`, `chainChanged`, `disconnect`; làm mới số cổ phần, quyền biểu quyết và trạng thái UI khi có thay đổi.
- Cung cấp liên kết tải chính thức `https://rabby.io/` nếu người dùng chưa cài ví.
- Thực hiện kiểm thử trực tiếp trên Rabby Wallet extension; không giả định mọi tính năng riêng của các ví khác đều khả dụng.

### FR-02 — Quản lý cổ phần

- Admin nhập địa chỉ ví và số cổ phần nguyên dương để `issue(address,uint256)`.
- Hiển thị `balanceOf`, `totalSupply`, lịch sử cấp phát (nếu có indexer/event).
- Frontend hỗ trợ `delegate(address)`; cung cấp nút **“Kích hoạt quyền biểu quyết”** cho `delegate(self)`.
- Hướng dẫn rõ: delegate **sau snapshot không làm tăng** quyền biểu quyết cho đề xuất đã chốt.

### FR-03 — Danh sách đề xuất

- Hiển thị ID, tiêu đề, mô tả ngắn, thời gian bắt đầu/kết thúc, snapshot, quorum, trạng thái.
- Có thể lọc theo trạng thái: Sắp diễn ra / Đang diễn ra / Đạt quorum & thông qua / Không thông qua / Không đạt quorum.
- Sắp xếp mới nhất, phân trang phía client trong MVP; nếu khối lượng lớn có thể sử dụng indexer.

### FR-04 — Tạo đề xuất

- Chỉ ví có vai trò `SECRETARY_ROLE` được phép gửi giao dịch tạo đề xuất.
- Trường yêu cầu: `title`, `description`, `startTime` hoặc `startBlock` theo mô hình contract, `duration`, `quorumPercent`.
- Validation FE: tiêu đề không rỗng, thời lượng > 0, quorum trong khoảng cho phép, thời gian bắt đầu sau snapshot, thời gian kết thúc sau bắt đầu.
- Contract lặp lại mọi validation cốt lõi, không tin dữ liệu từ frontend.

### FR-05 — Bỏ phiếu

- Có đúng ba lựa chọn của MVP: **Against (0) / For (1) / Abstain (2)**.
- Hiển thị số **quyền biểu quyết tại snapshot** trước khi bỏ phiếu.
- Chỉ cho bỏ phiếu khi đề xuất hợp lệ, đang mở, ví có quyền > 0 và chưa vote.
- Một ví chỉ bỏ phiếu một lần/đề xuất; đã vote thì hiển thị lựa chọn đã ghi nhận nếu dữ liệu có sẵn.
- Xử lý đầy đủ: gửi giao dịch → chờ xác nhận → thành công/thất bại.

### FR-06 — Kết quả và quorum

- `participation = forVotes + againstVotes + abstainVotes`.
- `quorumReached = participation >= quorumVotes`.
- **Quy tắc thông qua MVP:** khi hết hạn, đạt quorum **và** `forVotes > againstVotes`. Phiếu trắng được tính vào mức tham gia (quorum) nhưng không cộng vào For/Against.
- Quy tắc này **chỉ là mặc định cho bản demo**, cần chỉnh nếu điều lệ/quy chế bỏ phiếu của doanh nghiệp yêu cầu đa số trên tổng cổ phần hoặc ngưỡng đặc biệt.
- Hiển thị phần trăm có **mẫu số ghi rõ** (ví dụ % trên tổng phiếu đã bỏ hoặc % trên tổng quyền biểu quyết snapshot).

### FR-07 — Theo dõi sự kiện và lịch sử

- Contract phát sự kiện cho tạo đề xuất và bỏ phiếu (`ProposalCreated`, `VoteCast`).
- Giao diện có thể hiển thị transaction hash, block number và đường dẫn explorer trên testnet.
- Không coi event cache là dữ liệu chuẩn nếu chưa đối chiếu chain.

### FR-08 — Quản lý phân quyền

- Admin có chức năng cấp/thu hồi `SECRETARY_ROLE` thông qua smart contract.
- Chặn tương tác bất hợp lệ ở smart contract kể cả khi người dùng gọi RPC trực tiếp.

---

### FR-09 — Bầu ứng viên HĐQT (bắt buộc)

- Secretary/Admin tạo cuộc bầu với danh sách ứng viên, `seatCount`, snapshot, start/end, quorum và quy tắc hòa phiếu; kiểm tra `1 <= seatCount <= candidateCount`.
- Cổ đông chọn danh sách tối đa `seatCount` ứng viên **khác nhau** trong một giao dịch; mỗi người được chọn nhận trọng số của ví tại snapshot (không bầu dồn).
- Mỗi ví chỉ bỏ phiếu một lần cho cuộc bầu. Tỷ lệ tham gia/quorum đếm trọng số của ví **một lần**, không nhân với số ứng viên chọn.
- Sau kết thúc, xếp ứng viên giảm theo tổng phiếu; nếu hòa phiếu ở ghế cuối thì trạng thái `TieNeedsResolution`, cần bầu lại hoặc áp dụng quy tắc đã công bố.
- Điều kiện hợp lệ ngoài đời thực cần đối chiếu điều lệ/quy chế bầu cử (không mặc định bầu không dồn luôn hợp pháp).

### FR-10 — Quản trị sự cố và chốt quyền

- Hỗ trợ hủy proposal/election, pause/unpause, lý do và events; không sửa nội dung đã mở bầu.
- Chỉ self-delegate trong `ShareToken`; không cho ủy quyền tới ví khác kể cả khi gọi thẳng contract.
- Cho phép transfer nhưng luôn tính phiếu tại snapshot đã chốt trước giờ bắt đầu.

---

## 6. Đặc tả Smart Contract

### 6.1. `ShareToken.sol`

- Kế thừa `ERC20`, `ERC20Permit`, `ERC20Votes` và `Ownable` (mô hình theo bản thiết kế đầu vào).
- `name = "Company Share"`, `symbol = "CSH"`, `decimals = 0`.
- `issue(address to, uint256 amount)` chỉ `owner`, phát hành token.
- Hỗ trợ `delegate`, `getVotes`, `getPastVotes`, `getPastTotalSupply` từ ERC20Votes.
- Override các hàm theo **đúng phiên bản** OpenZeppelin đã khóa trong `package.json`.

**Lưu ý quan trọng:** ERC20Votes mặc định sử dụng checkpoint theo **block number**. Không được truyền timestamp vào `getPastVotes`/`getPastTotalSupply` trừ khi **cố ý cấu hình clock mode theo timestamp trên toàn hệ thống**. Bản ví dụ cũ sử dụng `block.timestamp - 1` làm snapshot cần chỉnh trước khi chạy.

### 6.2. `BoardVoting.sol`

Dữ liệu logic một đề xuất:

```solidity
struct Proposal {
    string title;
    string description;
    uint48 snapshotBlock;
    uint64 startTime;
    uint64 endTime;
    uint256 forVotes;
    uint256 againstVotes;
    uint256 abstainVotes;
    uint256 quorumVotes;
    bool exists;
}

enum Choice { Against, For, Abstain }
```

**Đây là mô hình dữ liệu mục tiêu, không phải code hoàn chỉnh có thể deploy trực tiếp.** Khi code cần xác định chính xác cơ chế snapshot/startTime:

- Ghi snapshot theo **block number** (hoặc đồng bộ timestamp-clock nếu đổi thiết kế).
- Snapshot phải là **block quá khứ** khi gọi `getPastVotes` vì contract không đọc được checkpoint ở current/future block.
- Tạo đề xuất ở một giao dịch/block trước khi bắt đầu vote; không cho mở bỏ phiếu khi snapshot còn nằm ở block hiện tại/chưa thành lịch sử.
- Xác định `quorumVotes` từ **total supply lịch sử tại đúng snapshot**, không dùng nguồn dữ liệu khác thời điểm.
- Không cho bỏ phiếu trước `startTime` hoặc sau `endTime`.
- Không cho tạo đề xuất thiếu quorum/timing hợp lệ; không cho vote vào đề xuất không tồn tại.
- `hasVoted[proposalId][voter]` ngăn mỗi địa chỉ vote hai lần.
- Có thể dùng `AccessControl` cho `DEFAULT_ADMIN_ROLE` và `SECRETARY_ROLE`.

**Chức năng API contract dự kiến:**

| Hàm | Quyền | Đọc/Ghi | Ý nghĩa |
|---|---|---|---|
| `issue(to, amount)` trên ShareToken | Owner | Ghi | Phát hành cổ phần |
| `delegate(delegatee)` trên ShareToken | Chủ ví | Ghi | Kích hoạt/ủy quyền biểu quyết |
| `balanceOf(account)` | Công khai | Đọc | Số token hiện tại |
| `getPastVotes(account, blockNo)` | Công khai | Đọc | Quyền tại snapshot |
| `createProposal(...)` | Secretary | Ghi | Tạo nghị quyết |
| `vote(id, choice)` | Ví đủ quyền | Ghi | Bỏ phiếu |
| `proposals(id)` | Công khai | Đọc | Thông tin đề xuất |
| `hasVoted(id, account)` | Công khai | Đọc | Kiểm tra đã bỏ phiếu |
| `state(id)` | Công khai | Đọc | Trạng thái đề xuất |
| `hasRole(role, account)` | Công khai | Đọc | Kiểm tra vai trò |

### 6.3. Chống gian lận và bảo mật

- Tránh double voting bằng snapshot + `hasVoted`.
- Tránh chuyển token giữa nhiều ví để tận dụng cùng số cổ phần tại thời điểm bỏ phiếu bằng việc chốt snapshot trước khi vote; phân tích riêng các cuộc tấn công mua/thuê quyền biểu quyết **trước snapshot**.
- `AccessControl`/`Ownable` kiểm soát quyền nhạy cảm.
- Không lấy kết quả tính trên client làm bằng chứng cuối cùng.
- Tương tác contract theo checks-effects-interactions; cân nhắc `ReentrancyGuard` khi có external calls/rủi ro thực tế.
- Cân nhắc `Pausable` cho quản trị sự cố, kèm quy tắc rõ ràng về quyền dừng/tác động lên thời hạn.
- Kiểm tra dữ liệu contract khi nhận transaction chưa final và các thay đổi do chain reorganization (đặc biệt indexer).

---

## 7. Đặc tả Frontend

### 7.1. Công nghệ bắt buộc

- Dùng **React + Tailwind CSS**, ưu tiên **TypeScript** theo bản thiết kế.
- Không sử dụng Bootstrap hoặc framework CSS khác trừ khi có yêu cầu mới.
- Sử dụng React Router, Zustand, ethers.js, Rabby Wallet.
- Viết component tái sử dụng, layout responsive từ mobile đến desktop.

### 7.2. Design tokens — màu

| Token | Giá trị | Công dụng |
|---|---|---|
| `--color-bg` | `#EAEFEA` | Nền website |
| `--color-ink` | `#14231C` | Heading, màu chủ đạo |
| `--color-accent` | `#2F4BFF` | Nhấn, đơn vị số, liên kết chủ động |
| `--color-card` | `#F7F9F6` | Thẻ nổi bật |
| `--color-heading` | `rgb(20 35 28 / 96%)` | Heading |
| `--color-description` | `rgb(20 35 28 / 64%)` | Text mô tả |
| `--color-eyebrow` | `rgb(20 35 28 / 58%)` | Nhãn uppercase |
| `--color-card-border` | `rgb(20 35 28 / 16%)` | Viền thẻ focal |

### 7.3. Typography

| Thành phần | Font | Weight | Letter-spacing | Line-height | Màu / ghi chú |
|---|---|---:|---|---:|---|
| Heading | Fraunces (`opsz: auto`) | 600 | `-0.03em` | `1.02` | Ink @96% |
| Cụm nhấn nghiêng | Fraunces italic | 600 | `-0.03em` | `1.02` | `#2F4BFF` |
| Mô tả | Inter | 400 | `0` | `1.6` | Ink @64%, mục tiêu dòng ~46ch |
| Eyebrow | Inter uppercase | 500 | `+0.14em` | `1.3` | Ink @58% |
| Số liệu | Fraunces + tabular nums | 600 | `-0.02em` | `1.0` | Ink @96%, đơn vị accent |
| Nút chính | Inter | 600 | `0` | `1.6` | Nền ink, chữ `#EAEFEA` |
| Tiêu đề thẻ focal | Fraunces | 600 | `-0.02em` | `1.2` | Thẻ nền card |

- **Bo góc:** nút chính `4px`; thẻ focal `6px`.
- Giá trị bảng màu/font là **bộ quy chuẩn đề xuất hiện tại**, có thể chỉnh nếu chủ dự án chốt thiết kế mới.
- Không tự ý thay bộ màu bằng palette mặc định của Tailwind.

### 7.4. Ví dụ cấu hình Tailwind CSS v4

```css
/* web/src/index.css — thiết kế minh họa theo Tailwind v4 */
@import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,600;1,9..144,600&family=Inter:wght@400;500;600&display=swap');
@import "tailwindcss";

@theme {
  --color-page: #EAEFEA;
  --color-ink: #14231C;
  --color-accent: #2F4BFF;
  --color-focal: #F7F9F6;
  --font-heading: "Fraunces", serif;
  --font-body: "Inter", sans-serif;
  --radius-button: 4px;
  --radius-focal: 6px;
}

:root { font-family: var(--font-body); background: var(--color-page); color: var(--color-ink); }
```

**Quy ước class minh họa:**

```tsx
<h1 className="font-heading text-5xl font-semibold leading-[1.02] tracking-[-0.03em] text-ink/95">
  Quản trị minh bạch.
</h1>
<p className="max-w-[46ch] font-body leading-[1.6] text-ink/65">...
</p>
<button className="rounded-button bg-ink px-5 py-3 font-body font-semibold text-page">Kết nối ví</button>
```

> Chú ý: triển khai Tailwind v3 và v4 khác cú pháp cấu hình; mục này **chủ đích dùng Tailwind v4**. Với màu opacity thực tế nên bám sát `96%`, `64%`, `58%` như bảng khi hoàn thiện; class ví dụ phía trên chỉ minh họa.

### 7.5. Pages / routing

| Route | Trang | Mục đích |
|---|---|---|
| `/` hoặc `/dashboard` | `Dashboard` | Tổng quan, kết nối ví, cổ phần/quyền, đề xuất |
| `/proposals/:id` | `ProposalDetail` | Nội dung, kết quả, bỏ phiếu, tx/history |
| `/proposals/create` | `CreateProposal` | Form tạo đề xuất (Secretary) |
| `/shareholders` | `Shareholders` | Phát hành và xem phân bổ token (Admin) |
| `*` | `NotFound` | Trang không tồn tại |

**Dashboard:** header + Connect Wallet; KPI tổng cổ phần, voting power; tab/lọc danh sách proposal; trạng thái và nút xem chi tiết.

**ProposalDetail:** tiêu đề, nội dung, snapshot, start/end, quorum; 3 lựa chọn bỏ phiếu; xác nhận giao dịch; thanh phần trăm For/Against/Abstain; kết quả và transaction explorer.

**CreateProposal:** form title/description/time/quorum; validation; chỉ hiển thị thao tác tạo nếu quyền contract hợp lệ; hiển thị gas/confirmation qua ví.

**Shareholders:** bảng ví/số token và form issue; chặn quyền ghi nếu không phải owner; lịch sử mint nếu có event/indexer.

### 7.6. Component đề xuất

- `AppLayout`, `Header`, `Sidebar` (nếu cần), `Footer`.
- `WalletConnectButton`, `WalletStatus`, `NetworkGuard`.
- `StatCard`, `ProposalCard`, `ProposalFilters`, `StatusBadge`.
- `VotingOptions`, `VoteResults`, `QuorumProgress`, `TransactionStatus`.
- `FormField`, `PrimaryButton`, `EmptyState`, `LoadingSkeleton`, `ErrorMessage`.

### 7.7. FE UX và accessibility

- Mobile-first; tối thiểu hỗ trợ mobile, tablet và desktop phổ biến.
- Cung cấp trạng thái: loading, empty, error, rejected transaction, pending/confirmed transaction.
- Hiển thị **gas fee dự kiến do ví cung cấp**, không tự khẳng định giao dịch miễn phí.
- `disabled` cho thao tác không được phép, **đồng thời** contract kiểm tra quyền.
- Không chỉ dùng màu để biểu thị trạng thái, bổ sung text/icon.
- Điều hướng bằng bàn phím, nhãn form, focus visible, contrast dễ đọc.
- Hiển thị timezone và đơn vị thời gian thống nhất, lưu trữ/mốc on-chain theo UTC/timestamp.
- Không hiển thị kết quả giao dịch “Thành công” trước khi nhận receipt xác nhận.

---

## 8. Quy tắc viết mã

**Coding rules:**

- Không hardcode contract address trực tiếp trong component; lấy từ biến môi trường/config theo network.
- Không commit private key, RPC secrets hay `.env` thực vào Git.
- FE gọi contract thông qua `lib/contracts.ts` và các hook/service, không lặp ABI/logic khắp trang.
- TypeScript type rõ ràng cho proposal/status; chuyển `bigint` sang số/chuỗi có kiểm soát, tránh mất độ chính xác.
- Không tin việc che nút trên FE thay cho xác thực quyền contract.
- Tên component PascalCase, hooks camelCase với tiền tố `use`, biến môi trường FE tiền tố `VITE_` **không chứa secret**.

---

## 9. Quyết định kiến trúc: không dùng Express/PostgreSQL

- Chỉ có **frontend React + Tailwind** kết nối trực tiếp **smart contract** qua `ethers.js` và **Rabby Wallet**; dữ liệu cốt lõi ở blockchain.
- FE truy vấn các view function, event và lịch sử giao dịch từ RPC. Nếu cần danh sách đề xuất/ứng viên, contract phải cung cấp cơ chế liệt kê phù hợp, tránh phụ thuộc indexer bên ngoài.
- Không thiết kế đăng nhập email/mật khẩu, REST API hoặc database PostgreSQL trong phạm vi hiện tại.
- Test local bằng Hardhat và triển khai Sepolia để demo; không deploy mainnet mặc định.

---

## 10. Kiểm thử và tiêu chí chấp nhận

### 10.1. Smart Contract tests

| ID | Tình huống | Kết quả mong đợi |
|---|---|---|
| TC-01 | Owner issue token thành công | Balance/supply cập nhật |
| TC-02 | Non-owner gọi issue | Revert |
| TC-03 | Người nhận token chưa delegate trước snapshot | Không tự nhiên có pastVotes |
| TC-04 | Self-delegate trước snapshot | Có voting power ở snapshot phù hợp |
| TC-05 | Secretary tạo đề xuất hợp lệ | Có đề xuất và event |
| TC-06 | Ví không có Secretary role tạo đề xuất | Revert |
| TC-07 | Vote trước khi bắt đầu | Revert |
| TC-08 | Ví có voting power tại snapshot vote | Tổng phiếu tăng đúng trọng số |
| TC-09 | Vote lần thứ hai cùng proposal | Revert |
| TC-10 | Ví không có quyền tại snapshot | Revert |
| TC-11 | Vote sau hạn | Revert |
| TC-12 | Chuyển token sau snapshot | Không thay trọng số ở proposal hiện tại |
| TC-13 | Không đạt quorum | `QuorumNotReached` |
| TC-14 | Đủ quorum và For > Against | `Passed` sau hạn |
| TC-15 | Đủ quorum nhưng For <= Against | `Rejected` sau hạn |
| TC-16 | Vote cho proposal ID không tồn tại | Revert |
| TC-17 | Delegate/mint tại block sau snapshot | Không tăng phiếu lịch sử |
| TC-18 | Lựa chọn vote không hợp lệ | Revert |

### 10.2. Frontend tests

- Rabby Wallet không cài, từ chối kết nối, chuyển tài khoản, sai mạng.
- Trang/tùy chọn hiển thị đúng vai trò; gọi trực tiếp contract với sai quyền vẫn bị từ chối.
- Hiển thị số cổ phần **khác** quyền biểu quyết khi chưa delegate.
- Transaction pending/confirmed/reverted và refetch trạng thái sau khi xác nhận.
- Đề xuất không tồn tại, danh sách trống, đề xuất đã đóng.
- Responsive, keyboard accessibility, tương phản và typography đúng bảng thiết kế.

### 10.3. Definition of Done (MVP)

- [ ] Smart contracts build/deploy trên Hardhat local.
- [ ] Kiểm thử pass các tình huống then chốt ở mục 10.1.
- [ ] Admin có thể cấp cổ phần; cổ đông delegate trước snapshot.
- [ ] Secretary tạo được đề xuất với thời gian và quorum hợp lệ.
- [ ] Cổ đông bỏ phiếu đúng **trọng số tại snapshot**; double vote bị chặn.
- [ ] Hệ thống tính/trình bày kết quả đúng quorum và ngưỡng thông qua.
- [ ] React + Tailwind hiển thị đủ bốn trang chính, theo design system.
- [ ] Ví Rabby Wallet, trạng thái giao dịch và sai mạng được xử lý.
- [ ] Có demo local; Sepolia nếu môi trường/điều kiện triển khai cho phép.
- [ ] Không có private key/secret trong source client hoặc repository.

---

## 11. Quy trình phát triển

1. **Khởi tạo monorepo**, khóa bộ version công cụ, tạo README và `.env.example`.
2. **Xây dựng ShareToken** và kiểm thử mint/delegate/checkpoints.
3. **Xây dựng BoardVoting** với snapshot block chuẩn, lifecycle, quorum và events.
4. **Test contract** đủ happy path + edge cases + permission.
5. **Deploy Hardhat local**, lưu địa chỉ/ABI cho web.
6. **Dựng FE React + Tailwind**, thiết lập font, màu, layout và router.
7. **Tích hợp Rabby Wallet/ethers**, hoàn thiện Dashboard → ProposalDetail → CreateProposal → Shareholders.
8. **E2E demo** nhiều ví: admin mint → shareholder delegate → secretary tạo proposal → bỏ phiếu → hết hạn → kết quả.
9. **Triển khai Sepolia** khi local ổn định.
10. **Hoàn thiện:** tests/coverage/gas reporting; demo Sepolia với Rabby Wallet.

---

## 12. Quyết định đã có và những điểm còn mở

### Đã xác nhận

- Đề tài: hệ thống bỏ phiếu HĐQT doanh nghiệp dựa vào lượng cổ phần.
- Công nghệ smart contract: Solidity, OpenZeppelin, Hardhat.
- Công nghệ FE: **React + Tailwind CSS**; TypeScript, Vite, ethers.js, Rabby Wallet, Zustand theo thiết kế ban đầu.
- Bộ màu và typography quy định tại mục 7.
- Các trang cốt lõi: Dashboard, ProposalDetail, CreateProposal, Shareholders, BoardElection.

### Đã chốt từ người dùng

- Có **biểu quyết nghị quyết** và **bầu ứng viên HĐQT**; không có **bầu dồn phiếu**.
- Chỉ **self-delegate**; không ủy quyền quyền biểu quyết giữa hai ví khác nhau.
- Không cần server **Express** riêng; triển khai FE → Rabby Wallet/ethers.js → Smart Contract.

### Đề xuất kỹ thuật mặc định (chờ xác nhận điều lệ khi áp dụng thực tế)

1. **Chuyển nhượng:** cho phép chuyển token nhưng khóa trọng số cuộc bỏ phiếu bằng snapshot trước khi mở bầu. Self-delegate trước snapshot; bảo đảm checkpoint đã ghi nhận.
2. **KYC:** bản demo dùng allowlist ví cổ đông và Admin phát hành token; không thu thập CCCD/thông tin nhạy cảm. Khi triển khai thực tế phải kiểm tra quyền sở hữu và đối chiếu hồ sơ cổ đông.
3. **Quorum:** `quorumPercent` configurable per proposal. After the deadline, a resolution passes if participation reaches quorum and `forVotes > againstVotes`. Abstain counts toward participation only. This MVP does not implement a separate 65% threshold.

4. **Bầu ứng viên không dồn:** người sở hữu N cổ phần chọn tối đa K ứng viên (K là số ghế), mỗi ứng viên nhận N phiếu. Xếp theo phiếu giảm dần, điều kiện/quy tắc xử lý hòa phiếu (ví dụ bầu lại) được công bố trước. Không có tính năng phân bổ N×K phiếu dồn cho ứng viên.
5. **Quản trị sự cố:** Secretary/Admin tạo và sửa **bản nháp**; trước khi cuộc bầu bắt đầu có thể hủy; khi đang diễn ra chỉ Admin được hủy và phải ghi lý do/event. Admin được pause/unpause; không sửa điều khoản hay phiếu đã ghi sau khi bắt đầu. Không gia hạn tự động khi pause, phải tạo lại cuộc bầu nếu sự cố ảnh hưởng tính công bằng.
6. **Testnet:** dùng Hardhat local và triển khai Sepolia cho phần demo; không bắt buộc mainnet.

### Điểm phải xác minh khi vận hành ngoài thực tế

- Cơ chế bầu HĐQT **không dồn phiếu** phải được Điều lệ công ty cho phép: xem khoản 3 Điều 148 Luật Doanh nghiệp (Văn bản hợp nhất 67/VBHN-VPQH năm 2025).
- Quorum, tỷ lệ thông qua, đối tượng có quyền dự họp và cách xác minh danh tính phải theo Điều lệ, loại nghị quyết và hình thức họp; các con số ở trên chỉ là cấu hình demo.
- Điều kiện kết thúc, xử lý phiếu trắng, hòa phiếu, nhiều vòng bầu, hủy và pause cần hoàn thiện thành các test case trước khi triển khai thực tế.

---

## 13. Quy tắc sử dụng file SPECS khi phát triển

- Xem file này là **single source of truth về yêu cầu sản phẩm**, trừ khi chủ dự án thay đổi.
- Trước khi code một tính năng, đối chiếu mục **FR**, **UI**, **Contract**, **Test** tương ứng.
- Khi phải đổi quyết định nghiệp vụ (snapshot/quorum/kiểu bầu), **cập nhật SPECS trước** rồi mới sửa code và test.
- Các ví dụ code trong bản thiết kế đầu vào là tham khảo, **không sao chép nguyên xi nếu có lệch clock mode/timing/phiên bản thư viện**.
- Cấu trúc thư mục có thể điều chỉnh cho phù hợp dự án; **không thêm Express/PostgreSQL** trừ khi người dùng thay đổi yêu cầu.

## 14. Quyết định kỹ thuật của bản triển khai local

- Nghị quyết chỉ dùng quy tắc hết hạn + đạt quorum + `For > Against`; không áp dụng ngưỡng đặc biệt 65% trong MVP.
- `quorumPercent` là số nguyên 1–100, lưu cùng cuộc biểu quyết; quorum cổ phần làm tròn lên: `(snapshotSupply * quorumPercent + 99) / 100`.
- FE chọn block đã xác nhận mới nhất làm snapshot; giao dịch tạo được thực thi ở block sau. Không lấy timestamp làm số block.
- Bản nháp là cuộc biểu quyết chưa đến startTime. Secretary được sửa tiêu đề, mô tả, lịch và quorum; snapshot giữ nguyên. Với cuộc bầu HĐQT, ứng viên và số ghế chỉ sửa trước startTime.
- Bầu HĐQT chọn ít nhất 1 và tối đa K ứng viên, không trùng index; tối đa 100 ứng viên trong demo để giới hạn chi phí đọc/xếp hạng. Hòa ở ghế cuối cần bầu lại bằng cuộc bầu mới.
- Deployer ban đầu có Admin và Secretary, đồng thời là owner token. Admin khác cần Secretary để tạo cuộc biểu quyết. Owner token và Admin có thể là hai địa chỉ khác nhau.
- Script chuẩn bị ví chỉ dành cho Hardhat local chain 31337; cấp ETH thử nghiệm, cổ phần và quyền demo theo địa chỉ công khai. Website vẫn yêu cầu người dùng ký mọi thao tác ghi qua Rabby. Không triển khai API/Express cho việc này.
