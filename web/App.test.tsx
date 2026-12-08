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
    expect(await screen.findByRole('alert')).toHaveTextContent('boom');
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
