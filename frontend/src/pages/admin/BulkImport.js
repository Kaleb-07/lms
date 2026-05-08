/**
 * BulkImport Component
 * File picker for .xlsx, submit to /api/v1/users/import, display results table
 * Accessible to Admin only
 * Validates: Requirements 2.6, 2.7
 */

import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import { selectUser } from '../../store/slices/authSlice';
import axios from 'axios';
import styled from 'styled-components';
import { toast } from 'react-toastify';
import FileUpload from '../../components/shared/FileUpload';
import DataTable from '../../components/shared/DataTable';
import { FaUpload, FaCheckCircle, FaTimesCircle, FaInfoCircle } from 'react-icons/fa';

// Styled Components
const Container = styled.div`
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem;
`;

const Header = styled.div`
  margin-bottom: 2rem;
`;

const Title = styled.h1`
  font-size: 2rem;
  margin-bottom: 0.5rem;
  color: #333;
`;

const Description = styled.p`
  font-size: 1rem;
  color: #666;
  margin-bottom: 1rem;
`;

const Card = styled.div`
  background: white;
  border-radius: 8px;
  padding: 2rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  margin-bottom: 2rem;
`;

const InfoBox = styled.div`
  background: #e7f3ff;
  border: 1px solid #b3d9ff;
  border-radius: 4px;
  padding: 1rem;
  margin-bottom: 1.5rem;
  display: flex;
  gap: 0.75rem;
`;

const InfoIcon = styled(FaInfoCircle)`
  color: #004085;
  font-size: 1.2rem;
  flex-shrink: 0;
  margin-top: 0.2rem;
`;

const InfoContent = styled.div`
  color: #004085;
  font-size: 0.9rem;
  line-height: 1.5;
`;

const InfoTitle = styled.div`
  font-weight: 600;
  margin-bottom: 0.5rem;
`;

const InfoList = styled.ul`
  margin: 0.5rem 0 0 1.5rem;
  padding: 0;
`;

const InfoListItem = styled.li`
  margin-bottom: 0.25rem;
`;

const ButtonGroup = styled.div`
  display: flex;
  gap: 1rem;
  margin-top: 1.5rem;
`;

const Button = styled.button`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1.5rem;
  background: ${(props) => (props.disabled ? '#6c757d' : props.secondary ? '#6c757d' : '#007bff')};
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 1rem;
  font-weight: 600;
  cursor: ${(props) => (props.disabled ? 'not-allowed' : 'pointer')};
  transition: background 0.2s;
  opacity: ${(props) => (props.disabled ? 0.6 : 1)};

  &:hover:not(:disabled) {
    background: ${(props) => (props.secondary ? '#5a6268' : '#0056b3')};
  }

  &:focus {
    outline: 2px solid #007bff;
    outline-offset: 2px;
  }
`;

const ResultsSection = styled.div`
  margin-top: 2rem;
`;

const ResultsHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1.5rem;
`;

const ResultsTitle = styled.h2`
  font-size: 1.5rem;
  color: #333;
  margin: 0;
`;

const StatsBadge = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  background: ${(props) => (props.success ? '#d4edda' : '#f8d7da')};
  color: ${(props) => (props.success ? '#155724' : '#721c24')};
  border-radius: 4px;
  font-weight: 600;
  font-size: 0.9rem;
`;

const SummaryGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  margin-bottom: 2rem;
`;

const SummaryCard = styled.div`
  background: ${(props) => props.bgColor || '#f8f9fa'};
  border-left: 4px solid ${(props) => props.borderColor || '#6c757d'};
  border-radius: 4px;
  padding: 1.5rem;
`;

const SummaryLabel = styled.div`
  font-size: 0.85rem;
  color: #666;
  margin-bottom: 0.5rem;
  text-transform: uppercase;
  letter-spacing: 0.5px;
`;

const SummaryValue = styled.div`
  font-size: 2rem;
  font-weight: 700;
  color: ${(props) => props.color || '#333'};
`;

const ErrorMessage = styled.div`
  background: #f8d7da;
  border: 1px solid #f5c6cb;
  border-radius: 4px;
  padding: 1rem;
  color: #721c24;
  margin-bottom: 1rem;
`;

const SuccessMessage = styled.div`
  background: #d4edda;
  border: 1px solid #c3e6cb;
  border-radius: 4px;
  padding: 1rem;
  color: #155724;
  margin-bottom: 1rem;
`;

const BulkImport = () => {
  const user = useSelector(selectUser);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [importResults, setImportResults] = useState(null);

  // Handle file selection
  const handleFileChange = (files) => {
    setSelectedFiles(files);
    setUploadError('');
    setImportResults(null); // Clear previous results
  };

  // Handle form submission
  const handleSubmit = async () => {
    if (selectedFiles.length === 0) {
      toast.error('Please select an Excel file to upload');
      return;
    }

    try {
      setUploading(true);
      setUploadError('');

      // Create FormData
      const formData = new FormData();
      formData.append('file', selectedFiles[0]);

      // Upload file
      const response = await axios.post(
        `${process.env.REACT_APP_LOCALHOST_PUBLIC_API}/v1/users/import`,
        formData,
        {
          withCredentials: true,
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );

      // Handle response
      if (response.data.success) {
        setImportResults({
          created: response.data.created,
          errors: response.data.errors || [],
          message: response.data.message,
        });

        if (response.data.created > 0) {
          toast.success(
            `Successfully imported ${response.data.created} student(s)!`
          );
        }

        if (response.data.errors && response.data.errors.length > 0) {
          toast.warning(
            `${response.data.errors.length} row(s) had errors. See details below.`
          );
        }

        // Clear file selection after successful upload
        setSelectedFiles([]);
      } else {
        setUploadError(response.data.message || 'Import failed');
        toast.error('Import failed');
      }

      setUploading(false);
    } catch (err) {
      console.error('Error uploading file:', err);
      const errorMessage =
        err.response?.data?.message ||
        'Failed to upload file. Please try again.';
      setUploadError(errorMessage);
      toast.error(errorMessage);
      setUploading(false);
    }
  };

  // Handle reset
  const handleReset = () => {
    setSelectedFiles([]);
    setUploadError('');
    setImportResults(null);
  };

  // Define columns for error table
  const errorColumns = [
    {
      key: 'row',
      label: 'Row #',
      sortable: true,
    },
    {
      key: 'email',
      label: 'Email',
      sortable: true,
    },
    {
      key: 'reason',
      label: 'Error Reason',
      sortable: true,
      render: (value) => (
        <span style={{ color: '#dc3545', fontWeight: 500 }}>{value}</span>
      ),
    },
  ];

  return (
    <Container>
      <Header>
        <Title>Bulk Student Import</Title>
        <Description>
          Upload an Excel (.xlsx) file to import multiple student accounts at
          once. The system will validate each row and report any errors.
        </Description>
      </Header>

      <Card>
        <InfoBox>
          <InfoIcon />
          <InfoContent>
            <InfoTitle>Excel File Format Requirements:</InfoTitle>
            <InfoList>
              <InfoListItem>
                <strong>Column 1:</strong> name (required)
              </InfoListItem>
              <InfoListItem>
                <strong>Column 2:</strong> lastname (required)
              </InfoListItem>
              <InfoListItem>
                <strong>Column 3:</strong> email (required, must be unique)
              </InfoListItem>
              <InfoListItem>
                <strong>Column 4:</strong> grade (optional, must be 9, 10, 11,
                or 12)
              </InfoListItem>
              <InfoListItem>
                <strong>Column 5:</strong> classSection (optional, class ID)
              </InfoListItem>
            </InfoList>
            <div style={{ marginTop: '0.5rem' }}>
              The first row should contain column headers. Rows with duplicate
              emails will be skipped and reported as errors.
            </div>
          </InfoContent>
        </InfoBox>

        {uploadError && <ErrorMessage>{uploadError}</ErrorMessage>}

        <FileUpload
          label="Select Excel File"
          accept={[
            '.xlsx',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          ]}
          maxSize={10 * 1024 * 1024} // 10MB
          multiple={false}
          onChange={handleFileChange}
          value={selectedFiles}
        />

        <ButtonGroup>
          <Button onClick={handleSubmit} disabled={selectedFiles.length === 0 || uploading}>
            <FaUpload />
            {uploading ? 'Importing...' : 'Import Students'}
          </Button>
          {(selectedFiles.length > 0 || importResults) && (
            <Button secondary onClick={handleReset} disabled={uploading}>
              Reset
            </Button>
          )}
        </ButtonGroup>
      </Card>

      {/* Import Results */}
      {importResults && (
        <ResultsSection>
          <ResultsHeader>
            <ResultsTitle>Import Results</ResultsTitle>
            {importResults.created > 0 && importResults.errors.length === 0 && (
              <StatsBadge success>
                <FaCheckCircle />
                All rows imported successfully
              </StatsBadge>
            )}
            {importResults.errors.length > 0 && (
              <StatsBadge>
                <FaTimesCircle />
                Some rows had errors
              </StatsBadge>
            )}
          </ResultsHeader>

          {importResults.message && (
            <SuccessMessage>{importResults.message}</SuccessMessage>
          )}

          <SummaryGrid>
            <SummaryCard bgColor="#d4edda" borderColor="#28a745">
              <SummaryLabel>Successfully Imported</SummaryLabel>
              <SummaryValue color="#155724">
                {importResults.created}
              </SummaryValue>
            </SummaryCard>

            <SummaryCard
              bgColor={importResults.errors.length > 0 ? '#f8d7da' : '#f8f9fa'}
              borderColor={importResults.errors.length > 0 ? '#dc3545' : '#6c757d'}
            >
              <SummaryLabel>Errors Encountered</SummaryLabel>
              <SummaryValue
                color={importResults.errors.length > 0 ? '#721c24' : '#666'}
              >
                {importResults.errors.length}
              </SummaryValue>
            </SummaryCard>
          </SummaryGrid>

          {importResults.errors.length > 0 && (
            <Card>
              <h3 style={{ marginBottom: '1rem', color: '#333' }}>
                Error Details
              </h3>
              <DataTable
                columns={errorColumns}
                data={importResults.errors}
                defaultPageSize={10}
                emptyMessage="No errors to display"
                defaultSortKey="row"
                defaultSortDirection="asc"
              />
            </Card>
          )}
        </ResultsSection>
      )}
    </Container>
  );
};

export default BulkImport;
