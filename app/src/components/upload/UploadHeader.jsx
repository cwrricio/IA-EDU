import "./styles/UploadHeader.css";

const UploadHeader = () => {
  return (
    <div className="upload-header">
      <div className="upload-header-top">
        <img src="/mentor.svg" alt="MentorIA" className="upload-logo" />
        <div className="upload-title-container">
          <h2 className="upload-title">Faça upload e confirme seus arquivos</h2>
          <p className="upload-subtitle">Envie arquivos PDF</p>
        </div>
      </div>
    </div>
  );
};

export default UploadHeader;
