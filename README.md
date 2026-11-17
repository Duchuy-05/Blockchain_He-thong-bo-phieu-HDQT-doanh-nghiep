# Board Voting

React + Tailwind dApp for weighted resolutions and non-cumulative board elections. Product requirements: SPECS-Board-Voting (1).md.

## Start locally

Use Node 22 LTS. The current machine has Node 25; Hardhat warns about unsupported Node although tests run.

Terminal 1:

```powershell
cd contracts-app
npm ci
npx hardhat node --hostname 127.0.0.1
```

Terminal 2 (from the project root):

```powershell
cd contracts-app
npx hardhat run scripts/deploy.ts --network localhost
cd ../web
npm ci
npm run dev -- --port 5173
```

Open http://127.0.0.1:5173. Deploy exports ABI and writes ignored `web/.env.local`. Local blocks mine every second; demo includes 2,000 shares, a resolution and a board election. Each redeployment creates a new data set and resets the frontend configuration to it. Restarting the local node removes local chain data.

## Prepare your Rabby address

New personal wallets have no local ETH, shares or roles. Supply only a public address. Run this once before transferring ownership to the demo wallet:

```powershell
cd contracts-app
$env:DEMO_WALLET = '0xYOUR_PUBLIC_WALLET_ADDRESS'
npx hardhat run scripts/prepare-wallet.ts --network localhost
```

This LOCAL-ONLY helper grants 100 demo ETH, 1,000 shares, Admin + Secretary and token ownership. No private key is requested or stored. Connect Rabby, approve switching/adding network 31337, and activate voting power. Then create a NEW ballot; pre-existing snapshots cannot gain votes retroactively. On public testnet, the issuer/admin must authorize distribution and roles rather than using this local helper.

Rabby network: Hardhat Local, RPC http://127.0.0.1:8545, chain ID 31337, currency ETH. All UI writes require confirmation in Rabby and consume local gas. Importing development accounts is optional; never use publicly known local test keys on public networks.

## Functions

- Public dashboard, filter/pagination, proposals/elections, snapshots, quorum and event history.
- ERC20 whole shares, owner issuance, self-delegation (including enforced restrictions for signatures), historical voting power and transferable shares.
- Resolutions: Against/For/Abstain; after end, quorum plus For > Against. Abstain counts participation.
- Elections: 1..K distinct candidates, no cumulative allocation, participation counted once; tied final seat requires a new election.
- Secretary creates/edits drafts and cancels before opening. Admin cancels active ballots with a reason, pauses/unpauses and grants/revokes Secretary. No automatic deadline extension.
- Transaction pending/confirmed/error, wrong-network guard, account/chain listeners; public RPC reads are independent of wallet connection.

## Verify

```powershell
cd contracts-app
npm test
cd ../web
npm test
npm run build
npx playwright install chromium
npx playwright test
```

Browser tests use an injected EIP-1193 test provider backed by the real local chain. They do not replace checking the real Rabby extension. Screenshots are generated in web/tests/e2e. Browser mutation tests must run only against the disposable local deployment, before handing token ownership to a personal address.

## Sepolia

Set `SEPOLIA_RPC_URL` and `DEPLOYER_PRIVATE_KEY` only in the deployment shell, run `npx hardhat run scripts/deploy.ts --network sepolia`, set `VITE_EXPLORER_URL=https://sepolia.etherscan.io`, and rebuild web. Never put private keys in VITE variables or commit them. Sepolia requires test ETH. This workspace has not been deployed to Sepolia.

For additional shareholder-only demo wallets, set `$env:DEMO_ROLE = 'shareholder'` before running the same preparation command. This does not transfer token ownership or grant admin roles. The helper can provision additional participants after ownership handoff, using Hardhat impersonation only inside the local command; no impersonation is used in the website.
