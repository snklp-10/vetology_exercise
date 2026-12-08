// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { App } from './App';

const item = (id: string, name: string) => ({
  id, species: 'dog', patientName: name, findings: 'Mild effusion.', status: 'final', createdAt: '2026-01-02T00:00:00.000Z',
});
const list = (items: unknown[], total = items.length, page = 1) => ({ items, page, pageSize: 10, total });
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => { fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const headerOf = (call: unknown[]) => ((call[1] as RequestInit).headers as Record<string, string>)['X-Clinic-Id'];

describe('case list', () => {
  it('shows loading, then the cases', async () => {
    fetchMock.mockImplementation(() => json(list([item('1', 'Bella'), item('2', 'Max')])));
    render(<App />);
    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);
    expect(await screen.findByText('Bella')).toBeInTheDocument();
    expect(screen.getByText('Max')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('shows an empty state', async () => {
    fetchMock.mockImplementation(() => json(list([])));
    render(<App />);
    expect(await screen.findByText(/no cases found/i)).toBeInTheDocument();
  });

  it('shows an error and retries', async () => {
    fetchMock.mockImplementationOnce(() => json({ error: 'boom' }, 500));
    fetchMock.mockImplementation(() => json(list([item('1', 'Bella')])));
    render(<App />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/something went wrong on our side/i);
    await userEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByText('Bella')).toBeInTheDocument();
  });

  it('every request carries X-Clinic-Id, and switching clinic changes it', async () => {
    fetchMock.mockImplementation(() => json(list([item('1', 'Bella')])));
    render(<App />);
    await screen.findByText('Bella');
    await userEvent.selectOptions(screen.getByLabelText(/clinic/i), 'clinic-b');
    await waitFor(() => expect(headerOf(fetchMock.mock.calls.at(-1)!)).toBe('clinic-b'));
    expect(fetchMock.mock.calls.map(headerOf)).toEqual(expect.arrayContaining(['clinic-a', 'clinic-b']));
    expect(fetchMock.mock.calls.every((c) => headerOf(c) !== undefined)).toBe(true);
  });

  it('status filter and pager send the right query', async () => {
    fetchMock.mockImplementation(() => json(list([item('1', 'Bella')], 25)));
    render(<App />);
    await screen.findByText('Bella');
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /next/i }));
    await waitFor(() => expect(fetchMock.mock.calls.at(-1)![0]).toBe('/cases?page=2'));
    await userEvent.selectOptions(screen.getByLabelText(/status/i), 'draft');
    await waitFor(() => expect(fetchMock.mock.calls.at(-1)![0]).toBe('/cases?page=1&status=draft'));
  });
});

describe('generate summary', () => {
  const setup = () => {
    const calls: unknown[][] = [];
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      calls.push([url, init]);
      if (init?.method === 'POST') return summaryResponses.shift()!();
      return json(list([item('c1', 'Bella')]));
    });
    return calls;
  };
  let summaryResponses: (() => Promise<Response>)[];
  beforeEach(() => { summaryResponses = []; });

  it('shows loading, then the summary and follow-up badge', async () => {
    let release!: () => void;
    summaryResponses.push(() => new Promise((r) => { release = () => r(new Response(JSON.stringify({ summary: 'All fine.', followUpRecommended: true, cached: false }))); }));
    const calls = setup();
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: /generate summary/i }));
    expect(screen.getByText(/generating/i)).toBeInTheDocument();
    release();
    expect(await screen.findByText('All fine.')).toBeInTheDocument();
    expect(screen.getByText(/follow-up recommended/i)).toBeInTheDocument();
    const post = calls.find((c) => (c[1] as RequestInit)?.method === 'POST')!;
    expect(post[0]).toBe('/cases/c1/summary');
    expect(headerOf(post)).toBe('clinic-a');
  });

  it('shows an error on 502 and retries', async () => {
    summaryResponses.push(() => json({ error: 'Model returned an invalid reply' }, 502));
    summaryResponses.push(() => json({ summary: 'Ok now.', followUpRecommended: false, cached: false }));
    setup();
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: /generate summary/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/unusable answer/i);
    await userEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByText('Ok now.')).toBeInTheDocument();
    expect(screen.queryByText(/follow-up recommended/i)).not.toBeInTheDocument();
  });
});

describe('fixed error messages', () => {
  it.each([
    [400, /request was not valid/i],
    [404, /case was not found/i],
    [429, /too many requests/i],
    [500, /went wrong on our side/i],
    [502, /unusable answer/i],
  ])('summary %i shows the fixed message, not server text', async (status, text) => {
    fetchMock.mockImplementation((_u: string, init?: RequestInit) =>
      init?.method === 'POST' ? json({ error: 'SECRET server text', stack: 'at x' }, status) : json(list([item('c1', 'Bella')])));
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: /generate summary/i }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(text);
    expect(alert).not.toHaveTextContent(/secret|stack/i);
  });
  it('network error shows a fixed message, not the exception text', async () => {
    fetchMock.mockImplementation(() => Promise.reject(new TypeError('Failed to fetch SECRET-host')));
    render(<App />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/could not reach the server/i);
    expect(alert).not.toHaveTextContent(/secret|failed to fetch/i);
  });
});
