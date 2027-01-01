import { readFileSync } from 'node:fs';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App.tsx';
import { FitCheck } from '../src/components/FitCheck.tsx';
import { SignLab } from '../src/components/SignLab.tsx';
import { createBlockReader } from '../src/lib/blocks.ts';
import { TARGET_START } from '../src/lib/countdown.ts';
import { fit } from '../src/lib/fit.ts';
import { signBoth } from '../src/lib/lab.ts';
import { pages } from '../src/lib/pages.ts';

afterEach(() => void vi.unstubAllGlobals());

describe('sub-sections', () => {
  it.each(pages.map((p) => [p.path, p] as const))('%s lists sections that exist, in page order', (path, p) => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
    const links = screen.getByRole('navigation', { name: 'On this page' }).querySelectorAll('a');
    expect([...links].map((a) => a.getAttribute('href')!.split('#')[1])).toEqual(p.sections.map((s) => s.id));
    const els = p.sections.map((s) => document.getElementById(s.id)!);
    els.forEach((el) => expect(el).toBeInTheDocument());
    for (let i = 1; i < els.length; i++) expect(els[i - 1]!.compareDocumentPosition(els[i]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(new Set([...document.querySelectorAll('[id]')].map((e) => e.id)).size).toBe(document.querySelectorAll('[id]').length);
  });
});

describe('signing demo', () => {
  it('makes real signatures that fail once the message changes', () => {
    const [ed, pq] = signBoth('hello');
    expect([ed!.signature.length, ed!.publicKeyBytes, pq!.signature.length, pq!.publicKeyBytes]).toEqual([64, 32, 2420, 1312]);
    for (const s of [ed!, pq!]) {
      expect(s.matches('hello')).toBe(true);
      expect(s.matches('hellp')).toBe(false);
    }
  });
  it('walks through sign, tamper and restore', async () => {
    const user = userEvent.setup();
    render(<SignLab />);
    await user.click(screen.getByRole('button', { name: 'Make keys and sign' }));
    expect(await screen.findAllByText('Signature matches the message')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Change one letter' }));
    expect(screen.getAllByText('Signature doesn’t match')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Put it back' }));
    expect(screen.getAllByText('Signature matches the message')).toHaveLength(2);
  });
});

describe('fit check', () => {
  it('uses the typed sizes', () => {
    expect(fit('ml-dsa-44', 1, 4096)).toMatchObject({ left: 362, fits: true });
    expect(fit('ml-dsa-44', 2, 4096).fits).toBe(false);
    expect(fit('ml-dsa-44', 2, 8192)).toMatchObject({ left: 724, fits: true });
  });
  it('answers to the slider and the scheme', () => {
    render(<FitCheck />);
    expect(screen.getAllByText('Doesn’t fit')).toHaveLength(1);
    fireEvent.change(screen.getByRole('slider'), { target: { value: '4' } });
    expect(screen.getAllByText('Doesn’t fit')).toHaveLength(3);
    fireEvent.click(screen.getByRole('radio', { name: 'Ed25519' }));
    expect(screen.queryByText('Doesn’t fit')).toBeNull();
  });
});

describe('block reader', () => {
  it('reads the newest blocks, then only what is new', async () => {
    const asked: number[] = [];
    let tip = 100;
    vi.stubGlobal('fetch', vi.fn(async (_: string, init: RequestInit) => Response.json(
      JSON.parse(String(init.body)).map(({ id, method, params }: { id: number; method: string; params: number[] }) => {
        if (method === 'getBlock') asked.push(params[0]!);
        return {
          id,
          result: method === 'getSlot' ? tip
            : method === 'getBlocks' ? Array.from({ length: tip - params[0]! + 1 }, (_, i) => params[0]! + i)
            : { transactions: params[0] === 102 ? [{ transaction: { signatures: ['1'.repeat(5099)] } }, { transaction: { signatures: ['1'.repeat(88)] } }] : [] },
        };
      }),
    )));
    const read = createBlockReader();
    expect(await read()).toHaveLength(40);
    asked.length = 0;
    tip = 102;
    const tiles = await read();
    expect(asked).toEqual([101, 102]);
    expect(tiles).toHaveLength(40);
    expect(tiles.at(-1)).toEqual({ slot: 102, transactions: 2, withMlDsa: 1 });
  });
});

it('the calendar file marks the same day as the countdown, as a target', () => {
  const ics = readFileSync('public/solana-post-quantum-target.ics', 'utf8');
  expect(ics).toContain(`DTSTART;VALUE=DATE:${new Date(TARGET_START).toISOString().slice(0, 10).replaceAll('-', '')}`);
  expect(ics.replace(/\r\n /g, '')).toContain('No exact day has been announced');
});
