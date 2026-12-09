import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

interface PaginationProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  itemLabel?: string;
}

export const Pagination: React.FC<PaginationProps> = ({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  itemLabel = 'data',
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    const pages: number[] = [1];
    const rangeStart = Math.max(2, currentPage - 1);
    const rangeEnd = Math.min(totalPages - 1, currentPage + 1);

    if (rangeStart > 2) pages.push(-1);
    for (let number = rangeStart; number <= rangeEnd; number += 1) {
      pages.push(number);
    }
    if (rangeEnd < totalPages - 1) pages.push(-2);
    pages.push(totalPages);
    return pages;
  }, [currentPage, totalPages]);

  const goTo = (target: number) => {
    const next = Math.min(Math.max(1, target), totalPages);
    if (next !== currentPage) onPageChange(next);
  };

  return (
    <div className="flex flex-col gap-3 border-t border-emerald-900/10 bg-emerald-950/[0.025] px-5 py-3.5 text-xs text-stone-600 sm:flex-row sm:items-center sm:justify-between print:hidden tabular-nums">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span>
          Menampilkan <strong className="text-stone-800">{startItem}</strong>–
          <strong className="text-stone-800">{endItem}</strong> dari{' '}
          <strong className="text-stone-800">{totalItems.toLocaleString('id-ID')}</strong> {itemLabel}
        </span>
        <span className="text-stone-400 hidden sm:inline">•</span>
        <span className="text-stone-500">
          Halaman <strong className="text-stone-800">{currentPage}</strong> / {totalPages}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
        <label className="flex items-center gap-1.5 text-[11px] text-stone-500">
          <span>Baris:</span>
          <select
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-[11px] font-bold text-stone-700 focus:outline-none focus:ring-2 focus:ring-emerald-600 cursor-pointer"
            aria-label="Jumlah baris per halaman"
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size} / halaman
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => goTo(currentPage - 1)}
            disabled={currentPage <= 1}
            aria-label="Halaman sebelumnya"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-600 transition hover:bg-stone-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="hidden items-center gap-1 sm:flex">
            {pageNumbers.map((number) =>
              number < 0 ? (
                <span key={`ellipsis-${number}`} className="px-1 text-stone-400">
                  …
                </span>
              ) : (
                <button
                  key={number}
                  type="button"
                  onClick={() => goTo(number)}
                  aria-label={`Halaman ${number}`}
                  aria-current={number === currentPage ? 'page' : undefined}
                  className={`h-8 min-w-8 rounded-lg border px-2 text-[11px] font-bold transition cursor-pointer ${
                    number === currentPage
                      ? 'border-emerald-700 bg-emerald-800 text-white shadow-sm'
                      : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {number}
                </button>
              )
            )}
          </div>

          <button
            type="button"
            onClick={() => goTo(currentPage + 1)}
            disabled={currentPage >= totalPages}
            aria-label="Halaman berikutnya"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-600 transition hover:bg-stone-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
