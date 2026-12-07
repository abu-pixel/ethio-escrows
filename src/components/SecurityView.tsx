import React, { useState } from 'react';
import { Check, Copy, FileCode2, ShieldCheck } from 'lucide-react';
import { computeTermsSha256 } from '../lib/api.ts';

const SOLIDITY_PREVIEW = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

contract EthioEscrowVault is ReentrancyGuard, AccessControl, Pausable {
    using SafeERC20 for IERC20;
    bytes32 public constant ARBITRATOR_ROLE = keccak256("ARBITRATOR_ROLE");
    uint16 public constant MAX_FEE_BPS = 250; // Hard 2.50% ceiling
    uint16 public constant BPS_DENOMINATOR = 10_000;

    enum EscrowType { UNIVERSAL_NICHE, P2P_CRYPTO }
    enum EscrowState { NONE, FUNDED, PROOF_SUBMITTED, DISPUTED, COMPLETED, REFUNDED }

    mapping(address => mapping(address => uint256)) public claimableBalances;
    // Full source located in /contracts/EthioEscrowVault.sol
}`;

export const SecurityView: React.FC = () => {
  const [title, setTitle] = useState('Bole Logistics ERP — Milestone 2 Delivery');
  const [niche, setNiche] = useState('FREELANCE_SOFTWARE');
  const [currency, setCurrency] = useState('ETB');
  const [amount, setAmount] = useState('85000');
  const [buyerId, setBuyerId] = useState('usr_client_selam');
  const [sellerId, setSellerId] = useState('usr_dev_dawit');
  const [deliverable, setDeliverable] = useState(
    'Full-stack logistics portal milestone 2 with automated invoicing'
  );
  const [computedHash, setComputedHash] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const handleCompute = async (e: React.FormEvent) => {
    e.preventDefault();
    const digest = await computeTermsSha256({
      title,
      nicheCategory: niche,
      terms: { deliverable },
      currency,
      amount: Number(amount) || 0,
      buyerId,
      sellerId,
    });
    setComputedHash(digest);
  };

  const copyContract = () => {
    navigator.clipboard?.writeText(SOLIDITY_PREVIEW).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-8">
      <section className="border-b border-slate-200 pb-6 dark:border-slate-800">
        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
          Defense-in-Depth Architecture
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Cryptographic Escrow Guarantees &amp; Smart Vault Invariants
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
          Ethio-Escrow isolates value custody from coordination logic. Review the security invariants active across the
          on-chain contract, API layer, and browser client.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            Active Security Safeguards
          </div>
          <ul className="mt-4 space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            <li>
              <strong className="text-slate-900 dark:text-slate-200">Pull-Over-Push Withdrawals:</strong> Released
              or refunded funds credit claimable balances instead of pushing directly, preventing contract DoS.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-slate-200">Idempotency-Key Enforcement:</strong> Every
              financial API mutation binds a UUID key to user and endpoint to eliminate duplicate execution on mobile
              networks.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-slate-200">Asymmetric P2P Crypto Protection:</strong> P2P
              crypto never auto-releases on timeout; only seller confirmation or arbitrator BPS ruling unlocks funds.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-slate-200">Volatile Memory Sessions:</strong> Signed Bearer
              tokens stay in JS memory (never localStorage), backed by scrypt hashing and constant-time HMAC checks.
            </li>
          </ul>
        </div>

        <form
          onSubmit={handleCompute}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Independent SHA-256 Terms Hash Verifier
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Recompute the canonical agreement digest locally in your browser using WebCrypto.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title"
              className="col-span-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <input
              type="text"
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
              placeholder="Niche"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Amount"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <input
                type="text"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                placeholder="ETB"
                className="w-20 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <input
              type="text"
              value={buyerId}
              onChange={(e) => setBuyerId(e.target.value)}
              placeholder="Buyer ID"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <input
              type="text"
              value={sellerId}
              onChange={(e) => setSellerId(e.target.value)}
              placeholder="Seller ID"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <input
              type="text"
              value={deliverable}
              onChange={(e) => setDeliverable(e.target.value)}
              placeholder="Deliverable"
              className="col-span-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            className="min-h-[40px] rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            Compute Browser SHA-256 Digest
          </button>
          {computedHash && (
            <div className="break-all rounded-lg bg-slate-50 p-2.5 font-mono text-[11px] text-slate-800 dark:bg-slate-950 dark:text-slate-200">
              {computedHash}
            </div>
          )}
        </form>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <FileCode2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            On-Chain Vault Contract (contracts/EthioEscrowVault.sol)
          </div>
          <button
            type="button"
            onClick={copyContract}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy Snippet'}
          </button>
        </div>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200">
          {SOLIDITY_PREVIEW}
        </pre>
      </section>
    </div>
  );
};
