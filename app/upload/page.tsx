'use client'

import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useCallback, useState, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import { 
  Upload, 
  FileText, 
  X, 
  CheckCircle,
  AlertCircle,
  ArrowLeft,
  Eye,
  Download
} from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'
import Image from 'next/image'
import { database } from '@/lib/db'

interface UploadedFile {
  file: File
  preview?: string
  progress: number
  status: 'uploading' | 'processing' | 'completed' | 'error'
  receiptId?: string
  error?: string
  extractedData?: any
}

export default function UploadPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [files, setFiles] = useState<UploadedFile[]>([])
  const [isProcessing, setIsProcessing] = useState(false)

  const userId = session?.user.id;

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login')
    }
  }, [status, router])

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const newFiles = acceptedFiles.map(file => ({
      file,
      preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
      progress: 0,
      status: 'uploading' as const
    }))
    
    setFiles(prev => [...prev, ...newFiles])
    
    // Process each file
    newFiles.forEach((fileObj, index) => {
      processFile(fileObj, files.length + index)
    })
  }, [files.length])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.webp'],
      'application/pdf': ['.pdf']
    },
    maxSize: 10 * 1024 * 1024, // 10MB
    multiple: true
  })

  const processFile = async (fileObj: UploadedFile, index: number) => {
    setIsProcessing(true)
    
    try {
      console.log("uploading file")
      const formData = new FormData()
      formData.append('file', fileObj.file)

      // Update progress
      updateFileStatus(index, { progress: 20, status: 'processing' })
      // console.log("before")

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      })

      // console.log("after");
      // console.log("response:",response)
      // const res = await response.json()
      // console.log("res:",res)

      if (!response.ok) {
        console.log("error data", await response.json());
        throw new Error('Upload failed')
      }

      updateFileStatus(index, { progress: 50 })
      const result = await response.json()
      // console.log("before parsing")
      // const parsed = await JSON.parse(result)
      // console.log("after parsing ", parsed);

      // console.log(typeof result)
      // console.log("result:", result)
      // console.log(result.vendor)

      // const receiptData = {
      //   fileUrl: result.fileUrl || "",
      //   fileName: result.fileName || "",
      //   fileType: result.fileType || "pdf",
      //   vendorName: result.vendor || "",
      //   invoiceNumber: result.invoiceNumber || "",
      //   invoiceDate: new Date(result.invoiceDate),
      //   dueDate: result.dueDate ? new Date(result.dueDate) : null,
      //   totalAmount: parseFloat(result.totalAmount || 0),
      //   taxAmount: parseFloat(result.taxAmount || 0),
      //   gstPercentage: result.gstPercentage ? parseFloat(result.gstPercentage) : null,
      //   vendorGstin: result.vendorGstin ? result.vendorGstin.toString() : null,
      //   currency: result.currency || "INR",
      //   items: result.items || [],
      //   status: result.status || "processing",
      
      //   // 👇 FIX: Add user relation properly
      //   user: {
      //     connect: {
      //       id: userId,
      //     },
      //   },
      // }

      // console.log("before calling")
      // const db = await database.createReceipt(receiptData)
      // console.log("after calling db");
      
      updateFileStatus(index, { 
        progress: 100, 
        status: 'completed', 
        receiptId: result.receiptId,
        extractedData: result.extractedData
      })

      toast.success(`${fileObj.file.name} processed successfully!`)
      
    } catch (error: any) {
      updateFileStatus(index, { 
        status: 'error', 
        error: error.message || 'Processing failed',
        progress: 0
      })
      console.log(error);
      toast.error(`Failed to process ${fileObj.file.name}`)
    } finally {
      setIsProcessing(false)
    }
  }

  const updateFileStatus = (index: number, updates: Partial<UploadedFile>) => {
    setFiles(prev => prev.map((file, i) => 
      i === index ? { ...file, ...updates } : file
    ))
  }

  const removeFile = (index: number) => {
    setFiles(prev => {
      const file = prev[index]
      if (file.preview) {
        URL.revokeObjectURL(file.preview)
      }
      return prev.filter((_, i) => i !== index)
    })
  }

  const getStatusIcon = (status: UploadedFile['status']) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case 'error':
        return <AlertCircle className="h-4 w-4 text-red-500" />
      default:
        return <div className="h-4 w-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />
    }
  }

  const getStatusColor = (status: UploadedFile['status']) => {
    switch (status) {
      case 'completed':
        return 'bg-green-500'
      case 'error':
        return 'bg-red-500'
      case 'processing':
        return 'bg-yellow-500'
      default:
        return 'bg-blue-500'
    }
  }

  if (status === 'loading') {
    return <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
    </div>
  }

  if (!session) {
    return null
  }

  return (
    <div className="min-h-screen bg-black">
      {/* Navigation */}
      <nav className="border-b border-white/10 bg-black/50 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <Button variant="ghost" size="icon" asChild>
                <Link href="/dashboard">
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </Button>
              <Link href="/" className="flex items-center space-x-2">
                <span className="text-xl font-bold gradient-text">PloughBack</span>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-4xl font-bold mb-2">Upload Invoices</h1>
          <p className="text-gray-400">
            Upload your invoices and let AI extract the data automatically
          </p>
        </motion.div>

        {/* Upload Area */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-8"
        >
          <Card className="glass-card border-white/20">
            <CardContent className="p-0">
              <div
                {...getRootProps()}
                className={`
                  border-2 border-dashed rounded-lg p-12 text-center cursor-pointer transition-colors
                  ${isDragActive 
                    ? 'border-primary bg-primary/10' 
                    : 'border-gray-600 hover:border-gray-500'
                  }
                `}
              >
                <input {...getInputProps()} />
                <Upload className={`h-16 w-16 mx-auto mb-4 ${isDragActive ? 'text-primary' : 'text-gray-400'}`} />
                <h3 className="text-xl font-semibold mb-2">
                  {isDragActive ? 'Drop files here' : 'Upload Invoice Files'}
                </h3>
                <p className="text-gray-400 mb-4">
                  Drag & drop files here, or click to browse
                </p>
                <div className="flex flex-wrap justify-center gap-2 text-sm text-gray-500">
                  <Badge variant="outline">PDF</Badge>
                  <Badge variant="outline">JPG</Badge>
                  <Badge variant="outline">PNG</Badge>
                  <Badge variant="outline">WebP</Badge>
                </div>
                <p className="text-xs text-gray-500 mt-2">Maximum file size: 10MB</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* File List */}
        {files.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="space-y-4"
          >
            <h2 className="text-2xl font-semibold">Processing Files</h2>
            
            {files.map((fileObj, index) => (
              <Card key={index} className="glass-card border-white/20">
                <CardContent className="p-6">
                  <div className="flex items-start space-x-4">
                    {/* Preview */}
                    <div className="flex-shrink-0">
                      {fileObj.preview ? (
                        <div className="relative w-16 h-16 rounded-lg overflow-hidden">
                          <Image
                            src={fileObj.preview}
                            alt={fileObj.file.name}
                            fill
                            className="object-cover"
                          />
                        </div>
                      ) : (
                        <div className="w-16 h-16 bg-gray-800 rounded-lg flex items-center justify-center">
                          <FileText className="h-8 w-8 text-gray-400" />
                        </div>
                      )}
                    </div>

                    {/* File Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="text-lg font-medium truncate">{fileObj.file.name}</h3>
                        <div className="flex items-center space-x-2">
                          <Badge 
                            variant="outline" 
                            className={`${getStatusColor(fileObj.status)} text-white border-0`}
                          >
                            {getStatusIcon(fileObj.status)}
                            <span className="ml-1 capitalize">{fileObj.status}</span>
                          </Badge>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => removeFile(index)}
                            disabled={fileObj.status === 'processing'}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>

                      <p className="text-sm text-gray-400 mb-3">
                        {(fileObj.file.size / 1024 / 1024).toFixed(2)} MB
                      </p>

                      {/* Progress Bar */}
                      {fileObj.status !== 'error' && (
                        <Progress value={fileObj.progress} className="mb-3" />
                      )}

                      {/* Error Message */}
                      {fileObj.error && (
                        <div className="text-red-400 text-sm mb-3">{fileObj.error}</div>
                      )}

                      {/* Extracted Data Preview */}
                      {fileObj.extractedData && (
                        <div className="bg-gray-900/50 rounded-lg p-3 mb-3">
                          <h4 className="text-sm font-medium mb-2">Extracted Data:</h4>
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div>
                              <span className="text-gray-400">Vendor:</span>{' '}
                              <span>{fileObj.extractedData.vendor_name || 'N/A'}</span>
                            </div>
                            <div>
                              <span className="text-gray-400">Amount:</span>{' '}
                              <span>₹{fileObj.extractedData.total_amount || 'N/A'}</span>
                            </div>
                            <div>
                              <span className="text-gray-400">Invoice #:</span>{' '}
                              <span>{fileObj.extractedData.invoice_number || 'N/A'}</span>
                            </div>
                            <div>
                              <span className="text-gray-400">Date:</span>{' '}
                              <span>{fileObj.extractedData.invoice_date || 'N/A'}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Actions */}
                      {fileObj.status === 'completed' && fileObj.receiptId && (
                        <div className="flex space-x-2">
                          <Button size="sm" variant="outline" asChild>
                            <Link href={`/receipt/${fileObj.receiptId}`}>
                              <Eye className="mr-1 h-3 w-3" />
                              View Details
                            </Link>
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </motion.div>
        )}

        {/* Actions */}
        {files.some(f => f.status === 'completed') && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="mt-8 text-center"
          >
            <Button asChild size="lg">
              <Link href="/dashboard">
                View Dashboard
              </Link>
            </Button>
          </motion.div>
        )}
      </div>
    </div>
  )
}