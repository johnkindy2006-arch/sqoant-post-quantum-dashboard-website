import { useState } from 'react';
import { FlipCard } from '../components/FlipCard.tsx';
import { Mark } from '../components/icons.tsx';
import { config } from '../config.ts';
import { getTokenState } from '../lib/token.ts';

export function Token({ mint = config.tokenMint }: { mint?: string | null }) {
  const token = getTokenState(mint);
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
    setTimeout(() => setCopied('no'), 2000);
  }

  return (
    <div className="token">
      <div>
        <div className="intro">
          <h1>{token.live ? 'The Sqoant token' : 'The Sqoant token is not live yet.'}</h1>
          <p className="lead">Sqoant plans to have its own token on Solana. {token.live ? 'This is its official mint address.' : 'It has not launched, and no date has been set.'}</p>
        </div>
        <section className="panel glow" id="mint" aria-label="Official mint address">
          <h2>Official mint address</h2>
          {token.live ? (
            <>
              <p className="mono mint">{token.mint}</p>
              <div className="row">
                <button type="button" className="button primary" onClick={() => void copy(token.mint)}>{copied === 'yes' ? 'Copied' : copied === 'failed' ? 'Select it to copy' : 'Copy address'}</button>
                <a className="button" href={`https://explorer.solana.com/address/${token.mint}`} target="_blank" rel="noreferrer">View on Solana Explorer</a>
              </div>
              <p className="sr-only" role="status">{copied === 'yes' && 'Address copied'}{copied === 'failed' && 'Copying failed. Select the address instead.'}</p>
            </>
          ) : (
            <>
              <p className="mint-empty">None yet</p>
              <p>It will be published here first. Until then, any token using the Sqoant name is not ours.</p>
            </>
          )}
        </section>
        <section className="section" id="terms" aria-labelledby="terms-title">
          <h2 id="terms-title">What the token is not</h2>
          <ul className="plain">
            <li><strong>Not a ticket.</strong> Every page here is free and works the same whether or not you hold it.</li>
            <li><strong>Not quantum protection.</strong> Holding it does nothing to secure your wallet.</li>
            <li><strong>Not a Solana project.</strong> Solana, the Solana Foundation, and Anza have no part in it.</li>
          </ul>
        </section>
        <section className="section" id="verify" aria-labelledby="verify-title">
          <h2 id="verify-title">How to spot a fake</h2>
          <ol className="plain">
            <li><strong>Start from this page.</strong> {token.live ? 'The address above is the official one.' : 'If there is no address here, there is no Sqoant token.'}</li>
            <li><strong>Compare every character.</strong> Anyone can copy a name and a logo. Nobody can copy a mint address.</li>
            <li><strong>Ignore addresses in messages.</strong> Replies, group chats and DMs are where fakes spread, even when they show this logo.</li>
          </ol>
        </section>
      </div>
      <div className="coin">
        <FlipCard
          name="Sqoant token"
          front={<><Mark size={132} /><p>Sqoant</p></>}
          back={<><p className="coin-word">{token.live ? 'Live on Solana' : 'Not live yet'}</p><p>{token.live ? 'Always match the full address before you trust a token.' : 'No mint address exists. Nobody can sell you this token today.'}</p></>}
        />
        <p className="hint">Tap the card to flip it.</p>
      </div>
    </div>
  );
}
