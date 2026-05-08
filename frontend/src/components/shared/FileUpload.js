/**
 * FileUpload Component
 * Drag-and-drop file input with size validation feedback
 * Validates: Requirements 5.1, 6.6, 9.1
 */

import React, { useState, useRef } from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { FaCloudUploadAlt, FaFile, FaTimes } from 'react-icons/fa';

// Styled Components
const UploadContainer = styled.div`
  width: 100%;
  margin: 1rem 0;
`;

const Label = styled.label`
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 600;
  color: #333;
  font-size: 0.95rem;
`;

const DropZone = styled.div`
  border: 2px dashed ${(props) => (props.isDragActive ? '#007bff' : props.hasError ? '#dc3545' : '#ccc')};
  border-radius: 8px;
  padding: 2rem;
  text-align: center;
  background: ${(props) => (props.isDragActive ? '#f0f8ff' : props.hasError ? '#fff5f5' : '#fafafa')};
  cursor: pointer;
  transition: all 0.3s ease;

  &:hover {
    border-color: ${(props) => (props.hasError ? '#dc3545' : '#007bff')};
    background: ${(props) => (props.hasError ? '#fff5f5' : '#f8f9fa')};
  }

  &:focus-within {
    outline: 2px solid #007bff;
    outline-offset: 2px;
  }
`;

const HiddenInput = styled.input`
  display: none;
`;

const UploadIcon = styled(FaCloudUploadAlt)`
  font-size: 3rem;
  color: ${(props) => (props.$hasError ? '#dc3545' : '#007bff')};
  margin-bottom: 1rem;
`;

const UploadText = styled.p`
  margin: 0.5rem 0;
  color: #666;
  font-size: 0.95rem;
`;

const UploadHint = styled.p`
  margin: 0.25rem 0;
  color: #999;
  font-size: 0.85rem;
`;

const ErrorMessage = styled.div`
  margin-top: 0.5rem;
  padding: 0.75rem;
  background: #f8d7da;
  color: #721c24;
  border: 1px solid #f5c6cb;
  border-radius: 4px;
  font-size: 0.9rem;
`;

const FileList = styled.ul`
  list-style: none;
  padding: 0;
  margin: 1rem 0 0 0;
`;

const FileItem = styled.li`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem;
  margin-bottom: 0.5rem;
  background: #f8f9fa;
  border: 1px solid #dee2e6;
  border-radius: 4px;
  transition: background 0.2s;

  &:hover {
    background: #e9ecef;
  }
`;

const FileInfo = styled.div`
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
`;

const FileIcon = styled(FaFile)`
  font-size: 1.2rem;
  color: #007bff;
  margin-right: 0.75rem;
  flex-shrink: 0;
`;

const FileDetails = styled.div`
  flex: 1;
  min-width: 0;
`;

const FileName = styled.div`
  font-weight: 500;
  color: #333;
  font-size: 0.9rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const FileSize = styled.div`
  color: #666;
  font-size: 0.8rem;
  margin-top: 0.2rem;
`;

const RemoveButton = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  padding: 0.5rem;
  color: #dc3545;
  font-size: 1.2rem;
  transition: color 0.2s;
  flex-shrink: 0;

  &:hover {
    color: #c82333;
  }

  &:focus {
    outline: 2px solid #dc3545;
    outline-offset: 2px;
    border-radius: 4px;
  }
`;

/**
 * Format file size in human-readable format
 */
const formatFileSize = (bytes) => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
};

/**
 * FileUpload Component
 * Provides drag-and-drop file upload with size validation
 * 
 * @param {string} label - Label text for the upload field
 * @param {number} maxSize - Maximum file size in bytes (default: 50MB)
 * @param {string[]} accept - Array of accepted file types (e.g., ['.pdf', '.doc'])
 * @param {boolean} multiple - Allow multiple file selection
 * @param {function} onChange - Callback function when files are selected
 * @param {File[]} value - Current selected files (controlled component)
 * @param {string} error - External error message to display
 */
const FileUpload = ({
  label,
  maxSize = 50 * 1024 * 1024, // 50MB default
  accept = [],
  multiple = false,
  onChange,
  value = [],
  error: externalError = '',
}) => {
  const [isDragActive, setIsDragActive] = useState(false);
  const [internalError, setInternalError] = useState('');
  const fileInputRef = useRef(null);

  const error = externalError || internalError;

  /**
   * Validate file size and type
   */
  const validateFiles = (files) => {
    const fileArray = Array.from(files);
    const errors = [];

    fileArray.forEach((file) => {
      // Check file size
      if (file.size > maxSize) {
        errors.push(`${file.name} exceeds maximum size of ${formatFileSize(maxSize)}`);
      }

      // Check file type if accept is specified
      if (accept.length > 0) {
        const fileExtension = '.' + file.name.split('.').pop().toLowerCase();
        const isAccepted = accept.some((type) => {
          if (type.startsWith('.')) {
            return fileExtension === type.toLowerCase();
          }
          // Handle MIME types
          return file.type === type;
        });

        if (!isAccepted) {
          errors.push(`${file.name} is not an accepted file type. Accepted: ${accept.join(', ')}`);
        }
      }
    });

    if (errors.length > 0) {
      setInternalError(errors.join('; '));
      return false;
    }

    setInternalError('');
    return true;
  };

  /**
   * Handle file selection
   */
  const handleFiles = (files) => {
    if (!files || files.length === 0) return;

    if (validateFiles(files)) {
      const fileArray = Array.from(files);
      if (multiple) {
        onChange([...value, ...fileArray]);
      } else {
        onChange(fileArray);
      }
    }
  };

  /**
   * Handle file input change
   */
  const handleInputChange = (e) => {
    handleFiles(e.target.files);
  };

  /**
   * Handle drag events
   */
  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    const files = e.dataTransfer.files;
    handleFiles(files);
  };

  /**
   * Handle click on drop zone
   */
  const handleClick = () => {
    fileInputRef.current?.click();
  };

  /**
   * Handle remove file
   */
  const handleRemoveFile = (index) => {
    const newFiles = value.filter((_, i) => i !== index);
    onChange(newFiles);
    setInternalError('');
  };

  /**
   * Handle keyboard navigation
   */
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleClick();
    }
  };

  return (
    <UploadContainer>
      {label && <Label>{label}</Label>}
      
      <DropZone
        isDragActive={isDragActive}
        hasError={!!error}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        tabIndex={0}
        role="button"
        aria-label="File upload area"
      >
        <HiddenInput
          ref={fileInputRef}
          type="file"
          onChange={handleInputChange}
          accept={accept.join(',')}
          multiple={multiple}
          aria-label="File input"
        />
        
        <UploadIcon $hasError={!!error} />
        <UploadText>
          {isDragActive
            ? 'Drop files here...'
            : 'Drag and drop files here, or click to select'}
        </UploadText>
        <UploadHint>
          {accept.length > 0 && `Accepted types: ${accept.join(', ')} • `}
          Maximum size: {formatFileSize(maxSize)}
        </UploadHint>
      </DropZone>

      {error && <ErrorMessage role="alert">{error}</ErrorMessage>}

      {value.length > 0 && (
        <FileList>
          {value.map((file, index) => (
            <FileItem key={`${file.name}-${index}`}>
              <FileInfo>
                <FileIcon />
                <FileDetails>
                  <FileName title={file.name}>{file.name}</FileName>
                  <FileSize>{formatFileSize(file.size)}</FileSize>
                </FileDetails>
              </FileInfo>
              <RemoveButton
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemoveFile(index);
                }}
                aria-label={`Remove ${file.name}`}
                type="button"
              >
                <FaTimes />
              </RemoveButton>
            </FileItem>
          ))}
        </FileList>
      )}
    </UploadContainer>
  );
};

FileUpload.propTypes = {
  label: PropTypes.string,
  maxSize: PropTypes.number,
  accept: PropTypes.arrayOf(PropTypes.string),
  multiple: PropTypes.bool,
  onChange: PropTypes.func.isRequired,
  value: PropTypes.arrayOf(PropTypes.instanceOf(File)),
  error: PropTypes.string,
};

export default FileUpload;
