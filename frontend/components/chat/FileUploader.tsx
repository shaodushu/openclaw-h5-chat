import React, { useState, useRef, DragEvent } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Upload, X, File, Image, Music, Video, FileText, Loader2 } from 'lucide-react';

interface FileUploaderProps {
  onUpload: (files: File[]) => void;
  maxSize?: number; // 字节
  allowedTypes?: string[];
  multiple?: boolean;
  className?: string;
}

export default function FileUploader({
  onUpload,
  maxSize = 10 * 1024 * 1024, // 10MB
  allowedTypes = ['image/*', 'audio/*', 'video/*', 'application/pdf', 'text/*'],
  multiple = true,
  className
}: FileUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (files: FileList | null) => {
    if (!files) return;
    
    const fileArray = Array.from(files);
    const validFiles: File[] = [];
    const errors: string[] = [];
    
    fileArray.forEach(file => {
      // 检查文件大小
      if (file.size > maxSize) {
        errors.push(`${file.name}: File too large (max ${formatFileSize(maxSize)})`);
        return;
      }
      
      // 检查文件类型
      if (allowedTypes.length > 0) {
        const isTypeAllowed = allowedTypes.some(type => {
          if (type.includes('*')) {
            const mainType = type.split('/')[0];
            return file.type.startsWith(mainType);
          }
          return file.type === type;
        });
        
        if (!isTypeAllowed) {
          errors.push(`${file.name}: File type not allowed`);
          return;
        }
      }
      
      validFiles.push(file);
    });
    
    if (errors.length > 0) {
      alert(errors.join('\n'));
    }
    
    if (validFiles.length > 0) {
      if (multiple) {
        setSelectedFiles(prev => [...prev, ...validFiles]);
      } else {
        setSelectedFiles(validFiles);
      }
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFileSelect(e.dataTransfer.files);
  };

  const handleUploadClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleRemoveFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0) return;
    
    setUploading(true);
    
    try {
      // 这里可以添加实际的上传逻辑
      // 例如上传到服务器或转换为 base64
      await new Promise(resolve => setTimeout(resolve, 1500)); // 模拟上传
      
      onUpload(selectedFiles);
      setSelectedFiles([]);
      setUploading(false);
    } catch (error) {
      console.error('Upload failed:', error);
      setUploading(false);
    }
  };

  const getFileIcon = (file: File) => {
    if (file.type.startsWith('image/')) return <Image className="h-5 w-5" />;
    if (file.type.startsWith('audio/')) return <Music className="h-5 w-5" />;
    if (file.type.startsWith('video/')) return <Video className="h-5 w-5" />;
    if (file.type === 'application/pdf') return <FileText className="h-5 w-5" />;
    return <File className="h-5 w-5" />;
  };

  return (
    <div className={cn("space-y-4", className)}>
      {/* 文件选择区域 */}
      <div
        className={cn(
          "border-2 border-dashed rounded-xl p-6 text-center transition-all duration-200",
          isDragging 
            ? "border-blue-500 bg-blue-500/10" 
            : "border-gray-600 hover:border-gray-500 bg-gray-900/30",
          "cursor-pointer"
        )}
        onClick={handleUploadClick}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          multiple={multiple}
          accept={allowedTypes.join(',')}
          onChange={(e) => handleFileSelect(e.target.files)}
        />
        
        <div className="flex flex-col items-center gap-3">
          <div className="h-12 w-12 rounded-full bg-gradient-to-r from-blue-500/20 to-purple-500/20 flex items-center justify-center">
            <Upload className="h-6 w-6 text-gray-400" />
          </div>
          
          <div>
            <h3 className="font-medium text-gray-200 mb-1">Upload files</h3>
            <p className="text-sm text-gray-400">
              {isDragging ? 'Drop files here' : 'Click or drag files to upload'}
            </p>
            <p className="text-xs text-gray-500 mt-2">
              Max size: {formatFileSize(maxSize)} • Allowed: {allowedTypes.map(t => t.split('/')[0]).join(', ')}
            </p>
          </div>
        </div>
      </div>
      
      {/* 已选择文件列表 */}
      {selectedFiles.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-gray-300">
            Selected Files ({selectedFiles.length})
          </h4>
          
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {selectedFiles.map((file, index) => (
              <div
                key={`${file.name}-${index}`}
                className="flex items-center justify-between p-3 rounded-lg bg-gray-800/50 border border-gray-700"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="h-10 w-10 rounded-lg bg-gray-700 flex items-center justify-center flex-shrink-0">
                    {getFileIcon(file)}
                  </div>
                  
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-gray-200 truncate">
                      {file.name}
                    </div>
                    <div className="text-xs text-gray-400">
                      {formatFileSize(file.size)} • {file.type}
                    </div>
                  </div>
                </div>
                
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => handleRemoveFile(index)}
                  className="h-8 w-8 text-gray-400 hover:text-red-400 hover:bg-red-500/20"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
          
          {/* 操作按钮 */}
          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSelectedFiles([])}
              className="flex-1 bg-gray-800/50 border-gray-700 text-gray-300 hover:bg-gray-700"
            >
              Clear All
            </Button>
            
            <Button
              type="button"
              size="sm"
              onClick={handleUpload}
              disabled={uploading}
              className="flex-1 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Uploading...
                </>
              ) : (
                `Upload ${selectedFiles.length} file${selectedFiles.length > 1 ? 's' : ''}`
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}