# Board Voting Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Xây dựng MVP biểu quyết nghị quyết và bầu HĐQT theo trọng số cổ phần tại snapshot, có thể demo trên Hardhat local với Rabby Wallet.

**Architecture:** ShareToken dùng checkpoint theo block; BoardVoting lưu nghị quyết, cuộc bầu, phiếu và kết quả trên chain. React đọc contract qua RPC và ký giao dịch qua Rabby; không có server hoặc database. Triển khai tuần tự theo ba chặng: contract độc lập, frontend tích hợp, demo và kiểm thử.

**Tech Stack:** Solidity, OpenZeppelin, Hardhat, React, TypeScript, Vite, Tailwind CSS, React Router, Zustand, ethers.js, Rabby Wallet.

**Spec:** `SPECS-Board-Voting (1).md` (đọc toàn bộ trước khi thực hiện).

## Global Constraints

- Một cổ phần = một đơn vị biểu quyết, `decimals() = 0`; chỉ self-delegate; cho phép transfer.
- Snapshot là block quá khứ trước khi mở vote; trọng số và total supply đều lấy ở cùng snapshot.
- Mỗi ví chỉ bỏ một phiếu mỗi cuộc; nghị quyết có Against=0, For=1, Abstain=2; abstain tính quorum; pass khi hết hạn, đủ quorum và For > Against.
- Bầu không dồn: tối đa K ứng viên khác nhau, mỗi ứng viên nhận toàn bộ trọng số snapshot, participation chỉ tính một lần; hòa ở ghế cuối phải báo `TieNeedsResolution`.
- Không có Express/PostgreSQL, KYC, bầu dồn, ẩn danh, thực thi nghị quyết hoặc mainnet mặc định. Không lưu private key trong frontend/repository.
- Contract kiểm tra quyền và validation; kết quả on-chain là nguồn chuẩn. Pause không xóa dữ liệu hoặc tự gia hạn.
- Frontend React + TypeScript + Vite + Tailwind, ethers, Zustand, React Router; token màu và font theo mục 7 SPECS; ưu tiên EIP-6963 để tìm đúng Rabby.
- Các con số và quy tắc demo không khẳng định phù hợp pháp lý thực tế. Giao diện thời gian có timezone; lưu UTC.
- Khóa các phiên bản tương thích và commit lockfile; không mặc định các API của các major version tương thích nhau.

## Review Focus

1. Snapshot trùng block hiện tại hoặc tổng cung bằng 0: không tạo cuộc bầu sai/quorum 0 (Task 2).
2. Chuyển token, mint hoặc delegate sau snapshot: không thay đổi quyền lịch sử (Task 2).
3. Chọn trùng ứng viên hoặc chọn nhiều hơn số ghế: revert và không ghi phiếu (Task 4).
4. Đổi tài khoản/mạng trong khi chờ receipt: không hiển thị kết quả giao dịch cho sai phiên ví (Task 7).
5. Số token lớn hơn `Number.MAX_SAFE_INTEGER`: hiển thị và so sánh chính xác bằng bigint (Task 8).

## Điểm cần thống nhất trước khi code nghiệp vụ

- SPECS mục 6 định nghĩa ngưỡng nghị quyết demo là `For > Against`, nhưng mục 12 còn đề xuất ngưỡng đặc biệt 65% và quorum >50%. Kế hoạch dùng quy tắc rõ ràng tại FR-06, quorum cấu hình từng cuộc theo phần trăm; chưa triển khai loại đặc biệt. Nếu muốn khác, cập nhật SPECS trước.
- SPECS vừa nêu draft có thể sửa, vừa không định nghĩa storage/lifecycle cho draft; Task 3 xác định draft on-chain và chỉ cho sửa trước start. Snapshot cố định ngay khi tạo, không được sửa.
- Cho phép chọn 1 đến K ứng viên; không có phiếu bầu rỗng. Quy tắc hòa là bầu lại ngoài cuộc bầu hiện tại; cuộc cũ không tự chọn người thắng.
- `quorumPercent` là số nguyên 1–100, `quorumVotes = ceil(snapshotSupply * quorumPercent / 100)`; điều này giúp không làm tròn xuống. `startTime` phải ở tương lai tại thời điểm tạo; snapshot chọn block quá khứ đã có checkpoint. Đây là quyết định kỹ thuật cần ghi vào SPECS trước khi triển khai nếu chưa được chủ dự án chấp thuận.
- Quyền quản lý token theo `Ownable`, quyền tạo/hủy theo `AccessControl`: deployer ban đầu là owner, admin và secretary. Admin khác chỉ tạo khi được cấp secretary; phù hợp bảng vai trò.

## Bản đồ file

| Đường dẫn | Trách nhiệm |
|---|---|
| `contracts-app/contracts/ShareToken.sol` | Phát hành, checkpoint và self-delegation |
| `contracts-app/contracts/BoardVoting.sol` | Vòng đời, quyền, nghị quyết và cuộc bầu |
| `contracts-app/test/*.test.ts` | Contract unit/integration tests |
| `contracts-app/scripts/deploy.ts` | Deploy local/Sepolia và xuất địa chỉ + ABI |
| `web/src/lib/contracts.ts`, `web/src/types/` | Config network, ABI, type và contract client |
| `web/src/store/walletStore.ts`, `web/src/hooks/useWallet.ts` | Khám phá Rabby, phiên ví và sự kiện |
| `web/src/services/`, `web/src/hooks/useVoting.ts` | Đọc/ghi contract, receipt và refresh |
| `web/src/pages/` | Dashboard, chi tiết, tạo, cổ đông, bầu HĐQT |
| `web/src/components/` | Layout, form, trạng thái, kết quả và giao dịch |
| `web/src/index.css`, `web/src/App.tsx` | Design tokens, accessibility, routing |
| `README.md`, `web/.env.example` | Hướng dẫn và cấu hình công khai |

---

### Task 1: Công cụ và ShareToken

**Files:** Modify `contracts-app/package.json`, `contracts-app/hardhat.config.ts`, `contracts-app/contracts/ShareToken.sol`, `contracts-app/test/ShareToken.test.ts`; create lockfile.

**Interfaces:** Produces `ShareToken(address initialOwner)`, `issue(address,uint256)`, ERC20 `transfer`, `delegate`, `delegateBySig`, `getPastVotes`, `getPastTotalSupply`, `owner`.

- [ ] Cấu hình Hardhat, TypeScript và OpenZeppelin ở các phiên bản tương thích; bật compiler Solidity tương thích với thư viện đã chọn, tạo lockfile.
- [ ] Viết test: `name == Company Share`, `symbol == CSH`, `decimals == 0`; owner issue 1000 cho A thành công, non-owner và issue số lượng 0 revert; trước self-delegate votes=0, sau self-delegate votes=1000; delegate sang B và delegateBySig sang B đều revert; transfer vẫn hoạt động.
- [ ] Chạy `cd contracts-app; npx hardhat test test/ShareToken.test.ts`: FAIL do chưa có implementation.
- [ ] Implement `ShareToken` dùng ERC20Votes/Permit, Ownable; chặn mọi đường delegate tới địa chỉ khác kể cả bằng chữ ký, nhưng cho self-delegate; `issue` chỉ owner và amount > 0.
- [ ] Chạy `npx hardhat test test/ShareToken.test.ts`: PASS; `npx hardhat compile`: thành công. Commit task sau khi xem diff và chỉ stage file của task.

### Task 2: Snapshot và nghị quyết

**Files:** Modify `contracts-app/contracts/BoardVoting.sol`, `contracts-app/test/BoardVoting.test.ts`.

**Interfaces:** Consumes `ShareToken.getPastVotes(address,uint256)`, `getPastTotalSupply(uint256)`. Produces `createProposal(string title,string description,uint48 snapshotBlock,uint64 startTime,uint64 endTime,uint8 quorumPercent) returns (uint256)`, `vote(uint256 id,uint8 choice)`, `state(uint256 id)`, `hasVoted(uint256,address)`, `proposalCount()`, `proposals(uint256)`.

- [ ] Viết tests tạo đề xuất hợp lệ và event; từ chối không phải secretary, title rỗng, quorum ngoài 1–100, snapshot hiện tại/tương lai, snapshot supply=0, start không ở tương lai hoặc end <= start. Kiểm tra supply=101, quorum=50 tạo `quorumVotes=51`.
- [ ] Viết tests vote trước start, sau end, id không tồn tại, choice=3, zero votes và double vote đều revert; tại snapshot A=1000, B=200 thì cộng đúng 1000/200; transfer/mint/delegate sau snapshot không đổi past votes. Test state trước start, active, hết hạn không quorum, pass, reject, For=Against và abstain tính quorum.
- [ ] Chạy `npx hardhat test test/BoardVoting.test.ts`: FAIL do chưa triển khai.
- [ ] Implement các interface; ID tăng từ 1; snapshot cố định, lấy past total supply và làm tròn quorum lên; `startTime <= block.timestamp < endTime` là active. Phát `ProposalCreated` và `VoteCast`; state trả `Pending`, `Active`, `QuorumNotReached`, `Passed`, `Rejected`, `Canceled`.
- [ ] Chạy `npx hardhat test`: PASS toàn bộ tests Tasks 1–2. Commit task sau khi xem diff.

### Task 3: Draft, hủy, pause và phân quyền

**Files:** Modify `contracts-app/contracts/BoardVoting.sol`, `contracts-app/test/BoardVoting.test.ts`.

**Interfaces:** Consumes Task 2. Produces `updateProposal(uint256 id,string title,string description,uint64 startTime,uint64 endTime,uint8 quorumPercent)`, `cancelProposal(uint256 id,string reason)`, `pause()`, `unpause()`, `SECRETARY_ROLE`, `hasRole`, `grantRole`, `revokeRole`.

- [ ] Viết tests secretary sửa/hủy proposal trước start; sau start sửa revert, secretary hủy revert, admin hủy với reason thành công; reason rỗng revert; không sửa/hủy proposal đã kết thúc. Kiểm tra grant/revoke role, non-admin pause revert, pause chặn tạo/sửa/vote nhưng đọc/state/cancel vẫn hoạt động; unpause không đổi endTime; event ghi lý do và hành động.
- [ ] Chạy `npx hardhat test test/BoardVoting.test.ts`: FAIL ở các trường hợp mới.
- [ ] Implement lifecycle, AccessControl và Pausable; update không thay snapshot và tính lại quorum theo supply snapshot; `cancelProposal` chỉ dùng trước end. Các thay đổi có event.
- [ ] Chạy `npx hardhat test`: PASS. Commit task sau khi xem diff.

### Task 4: Bầu ứng viên HĐQT

**Files:** Modify `contracts-app/contracts/BoardVoting.sol`; create `contracts-app/test/BoardElection.test.ts`.

**Interfaces:** Consumes Task 1–3. Produces `createElection(string title,string description,string[] candidates,uint16 seatCount,uint48 snapshotBlock,uint64 startTime,uint64 endTime,uint8 quorumPercent) returns (uint256)`, `voteElection(uint256 id,uint16[] candidateIndexes)`, `electionState(uint256 id)`, `electionCount()`, `getElection(uint256 id)`, `getCandidates(uint256 id)`, `hasVotedElection(uint256,address)`, `cancelElection(uint256 id,string reason)`, `updateElection(uint256 id,string title,string description,string[] candidates,uint16 seatCount,uint64 startTime,uint64 endTime,uint8 quorumPercent)`.

- [ ] Viết tests reject candidate rỗng/tên rỗng, seatCount=0 hoặc > candidateCount, không có quyền, invalid snapshot/timing/quorum; test update/cancel cùng phân quyền và timing như proposal.
- [ ] Viết tests A=1000 chọn 2 ứng viên cho 2 ghế: mỗi người +1000, participation +1000; trùng index, index ngoài danh sách, danh sách rỗng, quá 2 lựa chọn, vote lại hoặc zero votes đều revert và không thay kết quả. Test transfer sau snapshot không ảnh hưởng.
- [ ] Viết tests kết thúc không quorum, đủ quorum và có top K rõ ràng, hòa đúng ranh giới ghế => `TieNeedsResolution`, hòa ngoài ranh giới không chặn kết quả; before start/active/canceled trả đúng state.
- [ ] Chạy `npx hardhat test test/BoardElection.test.ts`: FAIL do thiếu API.
- [ ] Implement API và event tạo, sửa, hủy, vote; candidate index từ 0; giới hạn số ứng viên ở 100 để kết quả có thể đọc trong giới hạn gas demo; xếp hạng giảm dần bằng view, không phá hòa tùy tiện.
- [ ] Chạy `npx hardhat test`: PASS. Commit task sau khi xem diff.

### Task 5: Deploy và cấu hình đọc công khai

**Files:** Modify `contracts-app/scripts/deploy.ts`, `contracts-app/hardhat.config.ts`, `web/.env.example`, `README.md`; create `web/src/abi/ShareToken.json`, `web/src/abi/BoardVoting.json`.

**Interfaces:** Consumes constructors Tasks 1–4. Produces deploy script nhận network Hardhat và ghi ABI, địa chỉ triển khai vào file cấu hình local riêng không chứa secret; frontend dùng `VITE_CHAIN_ID`, `VITE_RPC_URL`, `VITE_SHARE_TOKEN_ADDRESS`, `VITE_BOARD_VOTING_ADDRESS`, `VITE_EXPLORER_URL`.

- [ ] Viết test deploy trên Hardhat local: contract có code, token owner và các role ban đầu đúng; ABI được xuất khớp artifact; biến không hợp lệ báo lỗi rõ.
- [ ] Chạy test deploy: FAIL trước khi có script; implement deploy, không đưa private key vào code hoặc biến `VITE_`.
- [ ] Chạy `npx hardhat test`, khởi động `npx hardhat node`, rồi `npx hardhat run scripts/deploy.ts --network localhost`: PASS và in địa chỉ hai contract. Ghi hướng dẫn local/Sepolia, không mặc định deploy public. Commit task sau khi xem diff.

### Task 6: Nền frontend và routing

**Files:** Modify `web/package.json`, `web/vite.config.ts`, `web/src/main.tsx`, `web/src/App.tsx`, `web/src/index.css`; create `web/index.html`, `web/src/components/layout/AppLayout.tsx`, page modules, lockfile.

**Interfaces:** Produces routes `/`, `/proposals/:id`, `/proposals/create`, `/shareholders`, `/elections/:id`, `/elections/create`, `*`; các page export component mặc định. Contract chưa được gọi trong task này.

- [ ] Cấu hình dependencies tương thích, Vitest + React Testing Library, script `dev`, `build`, `test`; thiết lập Tailwind, Fraunces/Inter và token chính xác theo mục 7 SPECS.
- [ ] Viết test render route `/`, route không tồn tại, keyboard focus và nhãn navigation; chạy `cd web; npm test -- --run`: FAIL trước implementation.
- [ ] Implement layout responsive, router, trang placeholder có nhãn tiếng Việt; trạng thái loading/error/empty có text. Chạy `npm test -- --run` và `npm run build`: PASS. Commit task sau khi xem diff.

### Task 7: Rabby và phiên giao dịch

**Files:** Modify `web/src/store/walletStore.ts`, `web/src/hooks/useWallet.ts`, `web/src/lib/contracts.ts`; create `web/src/services/wallet.ts`, `web/src/services/transactions.ts`, tương ứng `*.test.ts`.

**Interfaces:** Produces `discoverRabby(): Promise<EIP1193Provider | null>`, `connect(): Promise<void>`, `disconnect(): void`, `switchNetwork(): Promise<void>`, `sendAndWait(send: () => Promise<ContractTransactionResponse>): Promise<TransactionReceipt>`; store có account, chainId, connection state, session revision và lỗi.

- [ ] Viết tests EIP-6963 có nhiều ví chỉ chọn Rabby đã xác minh; không có ví hiển thị `https://rabby.io/`; rejected request không làm UI báo thành công; sai chain đề nghị switch/add khi thích hợp; accountsChanged, chainChanged, disconnect cập nhật và xóa dữ liệu phiên cũ.
- [ ] Viết test: đổi account hoặc chain sau khi gửi nhưng trước receipt thì receipt không ghi success/refetch vào phiên mới; rejected/reverted hiển thị error; pending chỉ thành confirmed sau receipt thành công.
- [ ] Chạy `npm test -- --run`: FAIL; implement discovery, `ethers.BrowserProvider`, listeners có cleanup, UI disconnect và guard session revision; đọc công khai dùng RPC provider cấu hình.
- [ ] Chạy `npm test -- --run` và `npm run build`: PASS. Commit task sau khi xem diff.

### Task 8: Dữ liệu contract, dashboard và chi tiết nghị quyết

**Files:** Modify `web/src/hooks/useVoting.ts`, `web/src/lib/contracts.ts`, `web/src/pages/Dashboard/`, `web/src/pages/ProposalDetail/`; create `web/src/types/voting.ts`, `web/src/services/voting.ts`, components kết quả và tests.

**Interfaces:** Produces `listProposals(): Promise<Proposal[]>`, `getProposal(id: bigint): Promise<Proposal>`, `getSnapshotVotes(id: bigint, account: string): Promise<bigint>`, `castVote(id: bigint, choice: 0 | 1 | 2): Promise<TransactionReceipt>`; `Proposal` chứa ID, title, description, snapshotBlock, start/end, quorum, counts và state tương ứng contract.

- [ ] Viết tests danh sách rỗng/lỗi, sort mới nhất, filter state và client pagination; detail id không tồn tại, quyền snapshot=0, đã vote, proposal đóng và các lựa chọn 0/1/2. Test 9007199254740993 cổ phần giữ nguyên chuỗi số, tính tỷ lệ không ép bigint sang Number không an toàn.
- [ ] Chạy `npm test -- --run`: FAIL; implement client đọc on-chain, dashboard, details, progress ghi rõ mẫu số, choices, pending/confirmed/reverted và refresh sau receipt; hiển thị transaction hash/block/explorer khi có cấu hình.
- [ ] Chạy `npm test -- --run` và `npm run build`: PASS. Commit task sau khi xem diff.

### Task 9: Tạo đề xuất và quản lý cổ đông

**Files:** Modify `web/src/pages/CreateProposal/`, `web/src/pages/Shareholders/`, `web/src/services/voting.ts`; create forms và tests.

**Interfaces:** Produces `createProposal(input: CreateProposalInput): Promise<TransactionReceipt>`, `issueShares(to: string, amount: bigint): Promise<TransactionReceipt>`, `selfDelegate(): Promise<TransactionReceipt>`; `CreateProposalInput` map chính xác tham số Task 2.

- [ ] Viết tests role secretary hiển thị form tạo; visitor/non-secretary không gửi; title trống, quorum ngoài 1–100, start quá khứ/end <= start và snapshot không hợp lệ báo lỗi. Test owner issue address hợp lệ và positive integer; non-owner không gửi.
- [ ] Viết tests balance khác current votes khi chưa delegate, nút self-delegate chỉ gọi địa chỉ ví hiện tại, cảnh báo delegate sau snapshot không làm tăng quyền lịch sử. Lịch sử mint có block range có thể cấu hình, có loading/error và không mặc định event cache là nguồn chuẩn.
- [ ] Chạy `npm test -- --run`: FAIL; implement form và các transaction qua Task 7; chỉ xác nhận thành công sau receipt. Chạy tests và build: PASS. Commit task sau khi xem diff.

### Task 10: Giao diện bầu HĐQT và quản trị

**Files:** Modify `web/src/pages/BoardElection/`, `web/src/pages/Dashboard/`, `web/src/services/voting.ts`; create election components và tests.

**Interfaces:** Produces `createElection(input: CreateElectionInput): Promise<TransactionReceipt>`, `getElection(id: bigint): Promise<Election>`, `voteElection(id: bigint, candidateIndexes: number[]): Promise<TransactionReceipt>`, `cancelProposal`, `cancelElection`, `pause`, `unpause`, `grantSecretary`, `revokeSecretary`.

- [ ] Viết tests tạo K ghế hợp lệ và danh sách ứng viên; selection 1..K, không trùng, không cho vote lại; hiển thị trọng số snapshot, participation chỉ một lần và `TieNeedsResolution` khi hòa ghế cuối; role guard cho sửa/hủy/pause/grant/revoke.
- [ ] Chạy `npm test -- --run`: FAIL; implement trang tạo/chi tiết bầu, xếp hạng, xử lý hòa, draft và quản trị sự cố tương ứng contract; thông báo reason và pause không gia hạn.
- [ ] Chạy `npm test -- --run` và `npm run build`: PASS. Commit task sau khi xem diff.

### Task 11: Demo, accessibility và nghiệm thu

**Files:** Modify `README.md`; create `web/tests/e2e/` và demo instructions nếu cần.

**Interfaces:** Consumes tất cả interfaces trước; không thêm API nghiệp vụ.

- [ ] Viết kịch bản demo local: deploy → owner issue 1000/200 → hai ví self-delegate → secretary tạo nghị quyết và cuộc bầu → bỏ phiếu → tăng thời gian local → kiểm tra quorum, kết quả, tie và transfer sau snapshot.
- [ ] Chạy `cd contracts-app; npx hardhat test`, sau đó `cd ../web; npm test -- --run; npm run build`: tất cả PASS. Chạy demo trên local chain với extension Rabby thật và ghi phiên bản ví, browser, kết quả từng bước; nếu môi trường thiếu extension thì ghi rõ chưa kiểm thử thực tế.
- [ ] Kiểm tra keyboard, focus visible, nhãn form, trạng thái không chỉ bằng màu, timezone và responsive mobile/tablet/desktop; chụp và xem giao diện trước khi kết luận hoàn tất. Sửa lỗi tìm được và chạy lại các kiểm thử liên quan.
- [ ] Kiểm tra `.env`, secret, README, ABI/network, `git status`; chỉ triển khai Sepolia khi có RPC và test funds, ghi rõ nếu chưa chạy. Commit task sau khi xem diff.
