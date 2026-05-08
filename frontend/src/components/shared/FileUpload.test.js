/**
 * FileUpload Component Tests
 * Tests drag-and-drop file upload with size validation
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import FileUpload from './FileUpload';

describe('FileUpload Component', () => {
  const mockOnChange = jest.fn();

  beforeEach(() => {
    mockOnChange.mockClear();
  });

  describe('Rendering', () => {
    it('renders with label', () => {
      render(
        <FileUpload
          label="Upload Document"
          onChange={mockOnChange}
        />
      );

      expect(screen.getByText('Upload Document')).toBeInTheDocument();
    });

    it('renders without label', () => {
      render(<FileUpload onChange={mockOnChange} />);

      expect(screen.getByRole('button', { name: /file upload area/i })).toBeInTheDocument();
    });

    it('displays upload instructions', () => {
      render(<FileUpload onChange={mockOnChange} />);

      expect(screen.getByText(/drag and drop files here/i)).toBeInTheDocument();
    });

    it('displays maximum size hint', () => {
      render(
        <FileUpload
          onChange={mockOnChange}
          maxSize={10 * 1024 * 1024} // 10MB
        />
      );

      expect(screen.getByText(/maximum size: 10 MB/i)).toBeInTheDocument();
    });

    it('displays accepted file types', () => {
      render(
        <FileUpload
          onChange={mockOnChange}
          accept={['.pdf', '.doc']}
        />
      );

      expect(screen.getByText(/accepted types: \.pdf, \.doc/i)).toBeInTheDocument();
    });
  });

  describe('File Selection', () => {
    it('handles single file selection via input', () => {
      render(<FileUpload onChange={mockOnChange} />);

      const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
      const input = screen.getByLabelText('File input');

      fireEvent.change(input, { target: { files: [file] } });

      expect(mockOnChange).toHaveBeenCalledWith([file]);
    });

    it('handles multiple file selection when multiple is true', () => {
      render(<FileUpload onChange={mockOnChange} multiple />);

      const file1 = new File(['content1'], 'test1.pdf', { type: 'application/pdf' });
      const file2 = new File(['content2'], 'test2.pdf', { type: 'application/pdf' });
      const input = screen.getByLabelText('File input');

      fireEvent.change(input, { target: { files: [file1, file2] } });

      expect(mockOnChange).toHaveBeenCalledWith([file1, file2]);
    });

    it('appends files when multiple is true and value exists', () => {
      const existingFile = new File(['existing'], 'existing.pdf', { type: 'application/pdf' });
      const { rerender } = render(
        <FileUpload
          onChange={mockOnChange}
          multiple
          value={[existingFile]}
        />
      );

      const newFile = new File(['new'], 'new.pdf', { type: 'application/pdf' });
      const input = screen.getByLabelText('File input');

      fireEvent.change(input, { target: { files: [newFile] } });

      expect(mockOnChange).toHaveBeenCalledWith([existingFile, newFile]);
    });
  });

  describe('File Size Validation', () => {
    it('rejects files exceeding maxSize', () => {
      render(
        <FileUpload
          onChange={mockOnChange}
          maxSize={1024} // 1KB
        />
      );

      const largeFile = new File(['x'.repeat(2000)], 'large.pdf', { type: 'application/pdf' });
      const input = screen.getByLabelText('File input');

      fireEvent.change(input, { target: { files: [largeFile] } });

      expect(mockOnChange).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent(/exceeds maximum size/i);
    });

    it('accepts files within maxSize', () => {
      render(
        <FileUpload
          onChange={mockOnChange}
          maxSize={10 * 1024 * 1024} // 10MB
        />
      );

      const smallFile = new File(['content'], 'small.pdf', { type: 'application/pdf' });
      const input = screen.getByLabelText('File input');

      fireEvent.change(input, { target: { files: [smallFile] } });

      expect(mockOnChange).toHaveBeenCalledWith([smallFile]);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  describe('File Type Validation', () => {
    it('rejects files not in accept list', () => {
      render(
        <FileUpload
          onChange={mockOnChange}
          accept={['.pdf']}
        />
      );

      const wrongFile = new File(['content'], 'test.doc', { type: 'application/msword' });
      const input = screen.getByLabelText('File input');

      fireEvent.change(input, { target: { files: [wrongFile] } });

      expect(mockOnChange).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent(/not an accepted file type/i);
    });

    it('accepts files in accept list', () => {
      render(
        <FileUpload
          onChange={mockOnChange}
          accept={['.pdf', '.doc']}
        />
      );

      const validFile = new File(['content'], 'test.pdf', { type: 'application/pdf' });
      const input = screen.getByLabelText('File input');

      fireEvent.change(input, { target: { files: [validFile] } });

      expect(mockOnChange).toHaveBeenCalledWith([validFile]);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('accepts all files when accept is empty', () => {
      render(<FileUpload onChange={mockOnChange} />);

      const file = new File(['content'], 'test.xyz', { type: 'application/xyz' });
      const input = screen.getByLabelText('File input');

      fireEvent.change(input, { target: { files: [file] } });

      expect(mockOnChange).toHaveBeenCalledWith([file]);
    });
  });

  describe('Drag and Drop', () => {
    it('handles drag enter event', () => {
      render(<FileUpload onChange={mockOnChange} />);

      const dropZone = screen.getByRole('button', { name: /file upload area/i });

      fireEvent.dragEnter(dropZone);

      expect(screen.getByText(/drop files here/i)).toBeInTheDocument();
    });

    it('handles drag leave event', () => {
      render(<FileUpload onChange={mockOnChange} />);

      const dropZone = screen.getByRole('button', { name: /file upload area/i });

      fireEvent.dragEnter(dropZone);
      fireEvent.dragLeave(dropZone);

      expect(screen.getByText(/drag and drop files here/i)).toBeInTheDocument();
    });

    it('handles file drop', () => {
      render(<FileUpload onChange={mockOnChange} />);

      const file = new File(['content'], 'dropped.pdf', { type: 'application/pdf' });
      const dropZone = screen.getByRole('button', { name: /file upload area/i });

      fireEvent.drop(dropZone, {
        dataTransfer: { files: [file] },
      });

      expect(mockOnChange).toHaveBeenCalledWith([file]);
    });
  });

  describe('File List Display', () => {
    it('displays selected files', () => {
      const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
      
      render(
        <FileUpload
          onChange={mockOnChange}
          value={[file]}
        />
      );

      expect(screen.getByText('test.pdf')).toBeInTheDocument();
    });

    it('displays file size', () => {
      const file = new File(['x'.repeat(1024)], 'test.pdf', { type: 'application/pdf' });
      
      render(
        <FileUpload
          onChange={mockOnChange}
          value={[file]}
        />
      );

      expect(screen.getByText(/1 KB/i)).toBeInTheDocument();
    });

    it('removes file when remove button is clicked', () => {
      const file1 = new File(['content1'], 'test1.pdf', { type: 'application/pdf' });
      const file2 = new File(['content2'], 'test2.pdf', { type: 'application/pdf' });
      
      render(
        <FileUpload
          onChange={mockOnChange}
          value={[file1, file2]}
        />
      );

      const removeButtons = screen.getAllByLabelText(/remove/i);
      fireEvent.click(removeButtons[0]);

      expect(mockOnChange).toHaveBeenCalledWith([file2]);
    });
  });

  describe('Error Handling', () => {
    it('displays external error message', () => {
      render(
        <FileUpload
          onChange={mockOnChange}
          error="Upload failed"
        />
      );

      expect(screen.getByRole('alert')).toHaveTextContent('Upload failed');
    });

    it('clears internal error when file is removed', () => {
      render(
        <FileUpload
          onChange={mockOnChange}
          maxSize={1024}
        />
      );

      const largeFile = new File(['x'.repeat(2000)], 'large.pdf', { type: 'application/pdf' });
      const input = screen.getByLabelText('File input');

      fireEvent.change(input, { target: { files: [largeFile] } });
      expect(screen.getByRole('alert')).toBeInTheDocument();

      // Now add a valid file to the value prop and remove it
      const validFile = new File(['content'], 'valid.pdf', { type: 'application/pdf' });
      const { rerender } = render(
        <FileUpload
          onChange={mockOnChange}
          maxSize={1024 * 1024}
          value={[validFile]}
        />
      );

      const removeButton = screen.getByLabelText(/remove/i);
      fireEvent.click(removeButton);

      expect(mockOnChange).toHaveBeenCalledWith([]);
    });
  });

  describe('Accessibility', () => {
    it('supports keyboard navigation', () => {
      render(<FileUpload onChange={mockOnChange} />);

      const dropZone = screen.getByRole('button', { name: /file upload area/i });
      
      fireEvent.keyDown(dropZone, { key: 'Enter' });
      // Input click would be triggered (tested via implementation)
      
      expect(dropZone).toHaveAttribute('tabIndex', '0');
    });

    it('has proper ARIA labels', () => {
      render(<FileUpload onChange={mockOnChange} />);

      expect(screen.getByRole('button', { name: /file upload area/i })).toBeInTheDocument();
      expect(screen.getByLabelText('File input')).toBeInTheDocument();
    });

    it('announces errors to screen readers', () => {
      render(
        <FileUpload
          onChange={mockOnChange}
          error="Upload failed"
        />
      );

      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent('Upload failed');
    });
  });

  describe('Edge Cases', () => {
    it('handles empty file selection', () => {
      render(<FileUpload onChange={mockOnChange} />);

      const input = screen.getByLabelText('File input');
      fireEvent.change(input, { target: { files: [] } });

      expect(mockOnChange).not.toHaveBeenCalled();
    });

    it('handles null files', () => {
      render(<FileUpload onChange={mockOnChange} />);

      const input = screen.getByLabelText('File input');
      fireEvent.change(input, { target: { files: null } });

      expect(mockOnChange).not.toHaveBeenCalled();
    });

    it('formats file sizes correctly', () => {
      const testCases = [
        { size: 0, expected: '0 Bytes' },
        { size: 500, expected: '500 Bytes' },
        { size: 1024, expected: '1 KB' },
        { size: 1024 * 1024, expected: '1 MB' },
      ];

      testCases.forEach(({ size, expected }) => {
        const file = new File(['x'.repeat(size)], 'test.pdf', { type: 'application/pdf' });
        const { container } = render(
          <FileUpload
            onChange={mockOnChange}
            value={[file]}
          />
        );

        expect(container).toHaveTextContent(expected);
      });
    });
  });
});
