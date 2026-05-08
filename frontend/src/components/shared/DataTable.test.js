/**
 * DataTable Component Tests
 * Tests sortable, paginated table functionality
 */

import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import DataTable from './DataTable';

describe('DataTable Component', () => {
  const mockColumns = [
    { key: 'name', label: 'Name', sortable: true },
    { key: 'email', label: 'Email', sortable: true },
    { key: 'grade', label: 'Grade', sortable: true },
    { key: 'actions', label: 'Actions', sortable: false },
  ];

  const mockData = [
    { id: 1, name: 'Alice Johnson', email: 'alice@example.com', grade: 95 },
    { id: 2, name: 'Bob Smith', email: 'bob@example.com', grade: 87 },
    { id: 3, name: 'Charlie Brown', email: 'charlie@example.com', grade: 92 },
    { id: 4, name: 'Diana Prince', email: 'diana@example.com', grade: 88 },
    { id: 5, name: 'Eve Adams', email: 'eve@example.com', grade: 91 },
  ];

  describe('Rendering', () => {
    it('renders table with columns', () => {
      render(<DataTable columns={mockColumns} data={mockData} />);

      expect(screen.getByText('Name')).toBeInTheDocument();
      expect(screen.getByText('Email')).toBeInTheDocument();
      expect(screen.getByText('Grade')).toBeInTheDocument();
      expect(screen.getByText('Actions')).toBeInTheDocument();
    });

    it('renders table with data rows', () => {
      render(<DataTable columns={mockColumns} data={mockData} />);

      expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
      expect(screen.getByText('bob@example.com')).toBeInTheDocument();
      expect(screen.getByText('92')).toBeInTheDocument();
    });

    it('displays empty message when no data', () => {
      render(<DataTable columns={mockColumns} data={[]} />);

      expect(screen.getByText('No data available')).toBeInTheDocument();
    });

    it('displays custom empty message', () => {
      render(
        <DataTable
          columns={mockColumns}
          data={[]}
          emptyMessage="No students found"
        />
      );

      expect(screen.getByText('No students found')).toBeInTheDocument();
    });
  });

  describe('Sorting', () => {
    it('sorts data ascending when column header is clicked', () => {
      render(<DataTable columns={mockColumns} data={mockData} />);

      const nameHeader = screen.getByRole('button', { name: /name/i });
      fireEvent.click(nameHeader);

      const rows = screen.getAllByRole('row');
      // First row is header, second row should be Alice (first alphabetically)
      expect(within(rows[1]).getByText('Alice Johnson')).toBeInTheDocument();
    });

    it('sorts data descending when column header is clicked twice', () => {
      render(<DataTable columns={mockColumns} data={mockData} />);

      const nameHeader = screen.getByRole('button', { name: /name/i });
      fireEvent.click(nameHeader); // Ascending
      fireEvent.click(nameHeader); // Descending

      const rows = screen.getAllByRole('row');
      // First row is header, second row should be Eve (last alphabetically)
      expect(within(rows[1]).getByText('Eve Adams')).toBeInTheDocument();
    });

    it('sorts numeric data correctly', () => {
      render(<DataTable columns={mockColumns} data={mockData} />);

      const gradeHeader = screen.getByRole('button', { name: /grade/i });
      fireEvent.click(gradeHeader);

      const rows = screen.getAllByRole('row');
      // First row is header, second row should be Bob (grade 87)
      expect(within(rows[1]).getByText('87')).toBeInTheDocument();
    });

    it('does not sort non-sortable columns', () => {
      render(<DataTable columns={mockColumns} data={mockData} />);

      const actionsHeader = screen.getByText('Actions');
      const initialFirstRow = screen.getAllByRole('row')[1];
      const initialFirstName = within(initialFirstRow).getByText('Alice Johnson');

      fireEvent.click(actionsHeader);

      const afterClickFirstRow = screen.getAllByRole('row')[1];
      expect(within(afterClickFirstRow).getByText('Alice Johnson')).toBeInTheDocument();
    });

    it('displays correct sort icon', () => {
      render(<DataTable columns={mockColumns} data={mockData} />);

      const nameHeader = screen.getByRole('button', { name: /name/i });
      
      // Check for ascending sort
      fireEvent.click(nameHeader);
      expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');

      // Check for descending sort
      fireEvent.click(nameHeader);
      expect(nameHeader).toHaveAttribute('aria-sort', 'descending');
    });

    it('resets to page 1 when sorting', () => {
      const largeData = Array.from({ length: 50 }, (_, i) => ({
        id: i,
        name: `Person ${i}`,
        email: `person${i}@example.com`,
        grade: 80 + i,
      }));

      render(<DataTable columns={mockColumns} data={largeData} defaultPageSize={10} />);

      // Go to page 2
      const nextButton = screen.getByLabelText('Next page');
      fireEvent.click(nextButton);

      // Sort by name
      const nameHeader = screen.getByRole('button', { name: /name/i });
      fireEvent.click(nameHeader);

      // Should be back on page 1
      expect(screen.getByText('Showing 1 to 10 of 50 entries')).toBeInTheDocument();
    });
  });

  describe('Pagination', () => {
    const largeData = Array.from({ length: 50 }, (_, i) => ({
      id: i,
      name: `Person ${i}`,
      email: `person${i}@example.com`,
      grade: 80 + i,
    }));

    it('displays correct number of rows per page', () => {
      render(<DataTable columns={mockColumns} data={largeData} defaultPageSize={10} />);

      const rows = screen.getAllByRole('row');
      // 1 header row + 10 data rows
      expect(rows).toHaveLength(11);
    });

    it('displays pagination info', () => {
      render(<DataTable columns={mockColumns} data={largeData} defaultPageSize={10} />);

      expect(screen.getByText('Showing 1 to 10 of 50 entries')).toBeInTheDocument();
    });

    it('navigates to next page', () => {
      render(<DataTable columns={mockColumns} data={largeData} defaultPageSize={10} />);

      const nextButton = screen.getByLabelText('Next page');
      fireEvent.click(nextButton);

      expect(screen.getByText('Showing 11 to 20 of 50 entries')).toBeInTheDocument();
    });

    it('navigates to previous page', () => {
      render(<DataTable columns={mockColumns} data={largeData} defaultPageSize={10} />);

      const nextButton = screen.getByLabelText('Next page');
      fireEvent.click(nextButton);

      const prevButton = screen.getByLabelText('Previous page');
      fireEvent.click(prevButton);

      expect(screen.getByText('Showing 1 to 10 of 50 entries')).toBeInTheDocument();
    });

    it('disables previous button on first page', () => {
      render(<DataTable columns={mockColumns} data={largeData} defaultPageSize={10} />);

      const prevButton = screen.getByLabelText('Previous page');
      expect(prevButton).toBeDisabled();
    });

    it('disables next button on last page', () => {
      render(<DataTable columns={mockColumns} data={largeData} defaultPageSize={10} />);

      // Navigate to last page
      const pageButtons = screen.getAllByRole('button').filter(btn => 
        btn.getAttribute('aria-label')?.startsWith('Page')
      );
      const lastPageButton = pageButtons[pageButtons.length - 1];
      fireEvent.click(lastPageButton);

      const nextButton = screen.getByLabelText('Next page');
      expect(nextButton).toBeDisabled();
    });

    it('changes page size', () => {
      render(<DataTable columns={mockColumns} data={largeData} defaultPageSize={10} />);

      const pageSizeSelect = screen.getByLabelText('Rows per page');
      fireEvent.change(pageSizeSelect, { target: { value: '25' } });

      expect(screen.getByText('Showing 1 to 25 of 50 entries')).toBeInTheDocument();
    });

    it('resets to page 1 when page size changes', () => {
      render(<DataTable columns={mockColumns} data={largeData} defaultPageSize={10} />);

      // Go to page 2
      const nextButton = screen.getByLabelText('Next page');
      fireEvent.click(nextButton);

      // Change page size
      const pageSizeSelect = screen.getByLabelText('Rows per page');
      fireEvent.change(pageSizeSelect, { target: { value: '25' } });

      expect(screen.getByText('Showing 1 to 25 of 50 entries')).toBeInTheDocument();
    });

    it('does not show pagination for single page', () => {
      render(<DataTable columns={mockColumns} data={mockData} defaultPageSize={10} />);

      expect(screen.queryByLabelText('Next page')).not.toBeInTheDocument();
    });
  });

  describe('Custom Rendering', () => {
    it('uses custom render function for column', () => {
      const columnsWithRender = [
        {
          key: 'name',
          label: 'Name',
          render: (value) => <strong>{value.toUpperCase()}</strong>,
        },
        { key: 'email', label: 'Email' },
      ];

      render(<DataTable columns={columnsWithRender} data={mockData} />);

      expect(screen.getByText('ALICE JOHNSON')).toBeInTheDocument();
    });

    it('passes row data to render function', () => {
      const columnsWithRender = [
        { key: 'name', label: 'Name' },
        {
          key: 'actions',
          label: 'Actions',
          render: (value, row) => <button>Edit {row.name}</button>,
        },
      ];

      render(<DataTable columns={columnsWithRender} data={mockData} />);

      expect(screen.getByText('Edit Alice Johnson')).toBeInTheDocument();
    });
  });

  describe('Sorting Edge Cases', () => {
    it('handles null values in sorting', () => {
      const dataWithNulls = [
        { id: 1, name: 'Alice', grade: 95 },
        { id: 2, name: null, grade: 87 },
        { id: 3, name: 'Charlie', grade: 92 },
      ];

      render(<DataTable columns={mockColumns} data={dataWithNulls} />);

      const nameHeader = screen.getByRole('button', { name: /name/i });
      fireEvent.click(nameHeader);

      // Null values should be sorted to the end
      const rows = screen.getAllByRole('row');
      expect(within(rows[1]).getByText('Alice')).toBeInTheDocument();
    });

    it('handles date sorting', () => {
      const columnsWithDate = [
        { key: 'name', label: 'Name' },
        { key: 'date', label: 'Date' },
      ];

      const dataWithDates = [
        { id: 1, name: 'Alice', date: '2024-01-15' },
        { id: 2, name: 'Bob', date: '2024-01-10' },
        { id: 3, name: 'Charlie', date: '2024-01-20' },
      ];

      render(<DataTable columns={columnsWithDate} data={dataWithDates} />);

      const dateHeader = screen.getByRole('button', { name: /date/i });
      fireEvent.click(dateHeader);

      const rows = screen.getAllByRole('row');
      expect(within(rows[1]).getByText('2024-01-10')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('supports keyboard navigation for sorting', () => {
      render(<DataTable columns={mockColumns} data={mockData} />);

      const nameHeader = screen.getByRole('button', { name: /name/i });
      
      fireEvent.keyDown(nameHeader, { key: 'Enter' });
      expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');

      fireEvent.keyDown(nameHeader, { key: ' ' });
      expect(nameHeader).toHaveAttribute('aria-sort', 'descending');
    });

    it('has proper ARIA labels for pagination', () => {
      const largeData = Array.from({ length: 50 }, (_, i) => ({
        id: i,
        name: `Person ${i}`,
        email: `person${i}@example.com`,
        grade: 80 + i,
      }));

      render(<DataTable columns={mockColumns} data={largeData} defaultPageSize={10} />);

      expect(screen.getByLabelText('Previous page')).toBeInTheDocument();
      expect(screen.getByLabelText('Next page')).toBeInTheDocument();
      expect(screen.getByLabelText('Rows per page')).toBeInTheDocument();
    });

    it('indicates current page with aria-current', () => {
      const largeData = Array.from({ length: 50 }, (_, i) => ({
        id: i,
        name: `Person ${i}`,
        email: `person${i}@example.com`,
        grade: 80 + i,
      }));

      render(<DataTable columns={mockColumns} data={largeData} defaultPageSize={10} />);

      const page1Button = screen.getByLabelText('Page 1');
      expect(page1Button).toHaveAttribute('aria-current', 'page');
    });

    it('has proper role attributes', () => {
      render(<DataTable columns={mockColumns} data={mockData} />);

      const sortableHeaders = screen.getAllByRole('button').filter(btn => 
        btn.tagName === 'TH'
      );
      
      sortableHeaders.forEach(header => {
        expect(header).toHaveAttribute('aria-sort');
      });
    });
  });

  describe('Default Props', () => {
    it('uses default page size', () => {
      const largeData = Array.from({ length: 50 }, (_, i) => ({
        id: i,
        name: `Person ${i}`,
        email: `person${i}@example.com`,
        grade: 80 + i,
      }));

      render(<DataTable columns={mockColumns} data={largeData} />);

      expect(screen.getByText('Showing 1 to 10 of 50 entries')).toBeInTheDocument();
    });

    it('uses default sort direction', () => {
      render(
        <DataTable
          columns={mockColumns}
          data={mockData}
          defaultSortKey="name"
        />
      );

      const nameHeader = screen.getByRole('button', { name: /name/i });
      expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
    });

    it('applies default sort on mount', () => {
      render(
        <DataTable
          columns={mockColumns}
          data={mockData}
          defaultSortKey="name"
          defaultSortDirection="desc"
        />
      );

      const rows = screen.getAllByRole('row');
      expect(within(rows[1]).getByText('Eve Adams')).toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('handles empty columns array', () => {
      render(<DataTable columns={[]} data={mockData} />);

      expect(screen.getByText('No data available')).toBeInTheDocument();
    });

    it('handles data without id field', () => {
      const dataWithoutId = [
        { name: 'Alice', email: 'alice@example.com', grade: 95 },
        { name: 'Bob', email: 'bob@example.com', grade: 87 },
      ];

      render(<DataTable columns={mockColumns} data={dataWithoutId} />);

      expect(screen.getByText('Alice')).toBeInTheDocument();
      expect(screen.getByText('Bob')).toBeInTheDocument();
    });

    it('handles very large datasets', () => {
      const veryLargeData = Array.from({ length: 1000 }, (_, i) => ({
        id: i,
        name: `Person ${i}`,
        email: `person${i}@example.com`,
        grade: 80 + (i % 20),
      }));

      render(<DataTable columns={mockColumns} data={veryLargeData} defaultPageSize={100} />);

      expect(screen.getByText('Showing 1 to 100 of 1000 entries')).toBeInTheDocument();
    });
  });
});
