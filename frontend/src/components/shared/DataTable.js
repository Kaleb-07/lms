/**
 * DataTable Component
 * Sortable, paginated table used by grading views and attendance sheets
 * Validates: Requirements 5.1, 6.6, 9.1
 */

import React, { useState, useMemo } from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { FaSortUp, FaSortDown, FaSort, FaChevronLeft, FaChevronRight } from 'react-icons/fa';

// Styled Components
const TableContainer = styled.div`
  width: 100%;
  overflow-x: auto;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  min-width: 600px;
`;

const TableHead = styled.thead`
  background: #f8f9fa;
  border-bottom: 2px solid #dee2e6;
`;

const TableBody = styled.tbody`
  tr:nth-child(even) {
    background: #f8f9fa;
  }

  tr:hover {
    background: #e9ecef;
  }
`;

const TableRow = styled.tr`
  border-bottom: 1px solid #dee2e6;

  &:last-child {
    border-bottom: none;
  }
`;

const TableHeader = styled.th`
  padding: 1rem;
  text-align: left;
  font-weight: 600;
  color: #333;
  font-size: 0.9rem;
  cursor: ${(props) => (props.sortable ? 'pointer' : 'default')};
  user-select: none;
  white-space: nowrap;
  position: relative;

  &:hover {
    background: ${(props) => (props.sortable ? '#e9ecef' : 'transparent')};
  }

  &:focus {
    outline: 2px solid #007bff;
    outline-offset: -2px;
  }
`;

const HeaderContent = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
`;

const SortIcon = styled.span`
  display: inline-flex;
  align-items: center;
  color: ${(props) => (props.active ? '#007bff' : '#999')};
  font-size: 0.9rem;
`;

const TableCell = styled.td`
  padding: 1rem;
  color: #333;
  font-size: 0.9rem;
  vertical-align: middle;
`;

const PaginationContainer = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  border-top: 1px solid #dee2e6;
  background: #f8f9fa;
  flex-wrap: wrap;
  gap: 1rem;
`;

const PaginationInfo = styled.div`
  color: #666;
  font-size: 0.9rem;
`;

const PaginationControls = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
`;

const PageButton = styled.button`
  padding: 0.5rem 0.75rem;
  background: ${(props) => (props.active ? '#007bff' : 'white')};
  color: ${(props) => (props.active ? 'white' : '#333')};
  border: 1px solid ${(props) => (props.active ? '#007bff' : '#dee2e6')};
  border-radius: 4px;
  cursor: ${(props) => (props.disabled ? 'not-allowed' : 'pointer')};
  opacity: ${(props) => (props.disabled ? 0.5 : 1)};
  transition: all 0.2s;
  font-size: 0.9rem;
  display: flex;
  align-items: center;
  gap: 0.25rem;

  &:hover:not(:disabled) {
    background: ${(props) => (props.active ? '#0056b3' : '#e9ecef')};
  }

  &:focus {
    outline: 2px solid #007bff;
    outline-offset: 2px;
  }
`;

const PageSizeSelect = styled.select`
  padding: 0.5rem;
  border: 1px solid #dee2e6;
  border-radius: 4px;
  background: white;
  color: #333;
  font-size: 0.9rem;
  cursor: pointer;

  &:focus {
    outline: 2px solid #007bff;
    outline-offset: 2px;
  }
`;

const EmptyMessage = styled.div`
  padding: 3rem;
  text-align: center;
  color: #999;
  font-size: 1rem;
`;

/**
 * DataTable Component
 * Provides sortable, paginated table functionality
 * 
 * @param {Array} columns - Array of column definitions
 *   Each column: { key, label, sortable, render }
 * @param {Array} data - Array of data objects to display
 * @param {number} defaultPageSize - Default number of rows per page
 * @param {Array} pageSizeOptions - Available page size options
 * @param {string} emptyMessage - Message to display when no data
 * @param {string} defaultSortKey - Initial sort column key
 * @param {string} defaultSortDirection - Initial sort direction ('asc' or 'desc')
 */
const DataTable = ({
  columns = [],
  data = [],
  defaultPageSize = 10,
  pageSizeOptions = [5, 10, 25, 50, 100],
  emptyMessage = 'No data available',
  defaultSortKey = null,
  defaultSortDirection = 'asc',
}) => {
  const [sortKey, setSortKey] = useState(defaultSortKey);
  const [sortDirection, setSortDirection] = useState(defaultSortDirection);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  /**
   * Handle column header click for sorting
   */
  const handleSort = (key) => {
    const column = columns.find((col) => col.key === key);
    if (!column || column.sortable === false) return;

    if (sortKey === key) {
      // Toggle direction if same column
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      // New column, default to ascending
      setSortKey(key);
      setSortDirection('asc');
    }
    setCurrentPage(1); // Reset to first page on sort
  };

  /**
   * Sort data based on current sort key and direction
   */
  const sortedData = useMemo(() => {
    if (!sortKey) return data;

    const sorted = [...data].sort((a, b) => {
      const aValue = a[sortKey];
      const bValue = b[sortKey];

      // Handle null/undefined values
      if (aValue == null && bValue == null) return 0;
      if (aValue == null) return 1;
      if (bValue == null) return -1;

      // Handle different data types
      if (typeof aValue === 'string' && typeof bValue === 'string') {
        return aValue.localeCompare(bValue);
      }

      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return aValue - bValue;
      }

      // Handle dates
      if (aValue instanceof Date && bValue instanceof Date) {
        return aValue.getTime() - bValue.getTime();
      }

      // Handle date strings
      const aDate = new Date(aValue);
      const bDate = new Date(bValue);
      if (!isNaN(aDate.getTime()) && !isNaN(bDate.getTime())) {
        return aDate.getTime() - bDate.getTime();
      }

      // Fallback to string comparison
      return String(aValue).localeCompare(String(bValue));
    });

    return sortDirection === 'desc' ? sorted.reverse() : sorted;
  }, [data, sortKey, sortDirection]);

  /**
   * Paginate sorted data
   */
  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    return sortedData.slice(startIndex, endIndex);
  }, [sortedData, currentPage, pageSize]);

  /**
   * Calculate pagination info
   */
  const totalPages = Math.ceil(sortedData.length / pageSize);
  const startRow = sortedData.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endRow = Math.min(currentPage * pageSize, sortedData.length);

  /**
   * Handle page change
   */
  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
    }
  };

  /**
   * Handle page size change
   */
  const handlePageSizeChange = (e) => {
    const newSize = parseInt(e.target.value, 10);
    setPageSize(newSize);
    setCurrentPage(1); // Reset to first page
  };

  /**
   * Render sort icon
   */
  const renderSortIcon = (columnKey) => {
    if (sortKey !== columnKey) {
      return (
        <SortIcon active={false}>
          <FaSort />
        </SortIcon>
      );
    }

    return (
      <SortIcon active={true}>
        {sortDirection === 'asc' ? <FaSortUp /> : <FaSortDown />}
      </SortIcon>
    );
  };

  /**
   * Render cell content
   */
  const renderCell = (row, column) => {
    if (column.render) {
      return column.render(row[column.key], row);
    }
    return row[column.key];
  };

  /**
   * Handle keyboard navigation for sortable headers
   */
  const handleHeaderKeyDown = (e, key) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSort(key);
    }
  };

  if (data.length === 0 || columns.length === 0) {
    return (
      <TableContainer>
        <EmptyMessage>{emptyMessage}</EmptyMessage>
      </TableContainer>
    );
  }

  return (
    <TableContainer>
      <Table>
        <TableHead>
          <TableRow>
            {columns.map((column) => (
              <TableHeader
                key={column.key}
                sortable={column.sortable !== false}
                onClick={() => handleSort(column.key)}
                onKeyDown={(e) => handleHeaderKeyDown(e, column.key)}
                tabIndex={column.sortable !== false ? 0 : -1}
                role={column.sortable !== false ? 'button' : undefined}
                aria-sort={
                  sortKey === column.key
                    ? sortDirection === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
              >
                <HeaderContent>
                  {column.label}
                  {column.sortable !== false && renderSortIcon(column.key)}
                </HeaderContent>
              </TableHeader>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {paginatedData.map((row, rowIndex) => (
            <TableRow key={row.id || rowIndex}>
              {columns.map((column) => (
                <TableCell key={column.key}>
                  {renderCell(row, column)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {totalPages > 1 && (
        <PaginationContainer>
          <PaginationInfo>
            Showing {startRow} to {endRow} of {sortedData.length} entries
          </PaginationInfo>

          <PaginationControls>
            <PageSizeSelect
              value={pageSize}
              onChange={handlePageSizeChange}
              aria-label="Rows per page"
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size} per page
                </option>
              ))}
            </PageSizeSelect>

            <PageButton
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              aria-label="Previous page"
            >
              <FaChevronLeft />
            </PageButton>

            {/* Page numbers */}
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (currentPage <= 3) {
                pageNum = i + 1;
              } else if (currentPage >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = currentPage - 2 + i;
              }

              return (
                <PageButton
                  key={pageNum}
                  active={currentPage === pageNum}
                  onClick={() => handlePageChange(pageNum)}
                  aria-label={`Page ${pageNum}`}
                  aria-current={currentPage === pageNum ? 'page' : undefined}
                >
                  {pageNum}
                </PageButton>
              );
            })}

            <PageButton
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              aria-label="Next page"
            >
              <FaChevronRight />
            </PageButton>
          </PaginationControls>
        </PaginationContainer>
      )}
    </TableContainer>
  );
};

DataTable.propTypes = {
  columns: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      sortable: PropTypes.bool,
      render: PropTypes.func,
    })
  ).isRequired,
  data: PropTypes.array.isRequired,
  defaultPageSize: PropTypes.number,
  pageSizeOptions: PropTypes.arrayOf(PropTypes.number),
  emptyMessage: PropTypes.string,
  defaultSortKey: PropTypes.string,
  defaultSortDirection: PropTypes.oneOf(['asc', 'desc']),
};

export default DataTable;
