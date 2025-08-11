'use client'

import { motion } from 'framer-motion'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { 
  ArrowLeft, 
  CheckCircle, 
  ExternalLink, 
  AlertCircle,
  Settings,
  FileText,
  Building,
  Key
} from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'
import { ZOHO_CLIENT_ID } from '@/config'

interface ZohoAuthStatus {
  connected: boolean
  organizationId?: string
  organizationName?: string
  expiresAt?: string
}

export default function ConnectZohoPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [authStatus, setAuthStatus] = useState<ZohoAuthStatus>({ connected: false })
  const [isLoading, setIsLoading] = useState(true)
  const [isConnecting, setIsConnecting] = useState(false)

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login')
      return
    }

    if (status === 'authenticated') {
      checkZohoStatus()
    }
  }, [status, router])

  useEffect(() => {
    // Check for success/error parameters
    const urlParams = new URLSearchParams(window.location.search)
    const success = urlParams.get('success')
    const error = urlParams.get('error')

    if (success === 'true') {
      toast.success('Zoho Books connected successfully!')
      checkZohoStatus()
      // Clean up URL
      window.history.replaceState({}, document.title, window.location.pathname)
    } else if (error) {
      let errorMessage = 'Failed to connect to Zoho Books'
      switch (error) {
        case 'access_denied':
          errorMessage = 'Access denied. Please try again and grant the required permissions.'
          break
        case 'no_code':
          errorMessage = 'Authorization code not received. Please try again.'
          break
        case 'callback_failed':
          errorMessage = 'Connection failed. Please check your credentials and try again.'
          break
      }
      toast.error(errorMessage)
      // Clean up URL
      window.history.replaceState({}, document.title, window.location.pathname)
    }
  }, [])

  const checkZohoStatus = async () => {
    try {
      const response = await fetch('/api/zoho/status')
      if (response.ok) {
        const data = await response.json()
        setAuthStatus(data)
      }
    } catch (error) {
      console.error('Failed to check Zoho status:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleConnect = () => {
    setIsConnecting(true)
    
    // Use India server for Zoho OAuth
    const authUrl = `https://accounts.zoho.in/oauth/v2/auth?` +
      `response_type=code&` +
      `client_id=${ZOHO_CLIENT_ID}&` +
      `scope=ZohoBooks.fullaccess.ALL&` +
      `redirect_uri=http://localhost:3000/api/zoho/connect&` +
      `access_type=offline&` +
      `prompt=consent`
    
      window.location.href = authUrl
  }

  const handleDisconnect = async () => {
    try {
      const response = await fetch('/api/zoho/disconnect', {
        method: 'POST'
      })
      
      if (response.ok) {
        setAuthStatus({ connected: false })
        toast.success('Zoho Books disconnected successfully')
      } else {
        toast.error('Failed to disconnect Zoho Books')
      }
    } catch (error) {
      toast.error('Failed to disconnect Zoho Books')
    }
  }

  if (status === 'loading' || isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      </div>
    )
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
          <h1 className="text-4xl font-bold mb-2">Connect Zoho Books</h1>
          <p className="text-gray-400">
            Connect your Zoho Books account to automatically create bills from uploaded invoices
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Connection Status */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="lg:col-span-2"
          >
            <Card className="glass-card border-white/20">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-2xl">Connection Status</CardTitle>
                    <CardDescription>
                      Current status of your Zoho Books integration
                    </CardDescription>
                  </div>
                  <Badge 
                    variant="outline" 
                    className={`${authStatus.connected ? 'bg-green-500' : 'bg-gray-500'} text-white border-0`}
                  >
                    {authStatus.connected ? (
                      <>
                        <CheckCircle className="mr-1 h-3 w-3" />
                        Connected
                      </>
                    ) : (
                      <>
                        <AlertCircle className="mr-1 h-3 w-3" />
                        Not Connected
                      </>
                    )}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                {authStatus.connected ? (
                  <div className="space-y-4">
                    <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4">
                      <div className="flex items-center mb-2">
                        <CheckCircle className="h-5 w-5 text-green-500 mr-2" />
                        <h3 className="font-semibold">Successfully Connected</h3>
                      </div>
                      <p className="text-sm text-gray-400">
                        Your Zoho Books account is connected and ready to receive invoices.
                      </p>
                    </div>

                    {authStatus.organizationName && (
                      <div className="flex items-center justify-between p-4 bg-gray-900/50 rounded-lg">
                        <div className="flex items-center">
                          <Building className="h-5 w-5 text-gray-400 mr-3" />
                          <div>
                            <p className="font-medium">{authStatus.organizationName}</p>
                            <p className="text-sm text-gray-400">Organization</p>
                          </div>
                        </div>
                      </div>
                    )}

                    {authStatus.expiresAt && (
                      <div className="flex items-center justify-between p-4 bg-gray-900/50 rounded-lg">
                        <div className="flex items-center">
                          <Key className="h-5 w-5 text-gray-400 mr-3" />
                          <div>
                            <p className="font-medium">
                              Expires: {new Date(authStatus.expiresAt).toLocaleDateString()}
                            </p>
                            <p className="text-sm text-gray-400">Access Token</p>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex space-x-3">
                      <Button
                        variant="outline"
                        onClick={handleDisconnect}
                        className="flex-1"
                      >
                        Disconnect
                      </Button>
                      <Button
                        onClick={handleConnect}
                        className="flex-1"
                        disabled={isConnecting}
                      >
                        {isConnecting ? 'Reconnecting...' : 'Reconnect'}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-4">
                      <div className="flex items-center mb-2">
                        <AlertCircle className="h-5 w-5 text-yellow-500 mr-2" />
                        <h3 className="font-semibold">Connection Required</h3>
                      </div>
                      <p className="text-sm text-gray-400">
                        Connect your Zoho Books account to automatically create bills from uploaded invoices.
                      </p>
                    </div>

                    <Button
                      onClick={handleConnect}
                      className="w-full"
                      disabled={isConnecting}
                    >
                      {isConnecting ? 'Connecting...' : 'Connect Zoho Books'}
                      <ExternalLink className="ml-2 h-4 w-4" />
                    </Button>

                    <p className="text-xs text-gray-500 text-center">
                      You'll be redirected to Zoho to authorize the connection
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* Benefits */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="glass-card border-white/20">
              <CardHeader>
                <CardTitle>Benefits</CardTitle>
                <CardDescription>
                  What you get with Zoho Books integration
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-start space-x-3">
                    <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                    <div>
                      <p className="font-medium">Automatic Bill Creation</p>
                      <p className="text-sm text-gray-400">
                        Bills are created automatically from uploaded invoices
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-start space-x-3">
                    <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                    <div>
                      <p className="font-medium">Vendor Management</p>
                      <p className="text-sm text-gray-400">
                        New vendors are created automatically
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-start space-x-3">
                    <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                    <div>
                      <p className="font-medium">Data Accuracy</p>
                      <p className="text-sm text-gray-400">
                        AI-extracted data ensures accuracy
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-start space-x-3">
                    <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                    <div>
                      <p className="font-medium">Time Savings</p>
                      <p className="text-sm text-gray-400">
                        No more manual data entry
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Instructions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mt-8"
        >
          <Card className="glass-card border-white/20">
            <CardHeader>
              <CardTitle>How It Works</CardTitle>
              <CardDescription>
                Step-by-step process of invoice automation
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="text-center">
                  <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-3">
                    <span className="text-primary font-bold">1</span>
                  </div>
                  <h3 className="font-medium mb-2">Upload Invoice</h3>
                  <p className="text-sm text-gray-400">
                    Upload your invoice files using our drag & drop interface
                  </p>
                </div>
                
                <div className="text-center">
                  <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-3">
                    <span className="text-primary font-bold">2</span>
                  </div>
                  <h3 className="font-medium mb-2">AI Extraction</h3>
                  <p className="text-sm text-gray-400">
                    Our AI extracts vendor, amount, and line item details
                  </p>
                </div>
                
                <div className="text-center">
                  <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-3">
                    <span className="text-primary font-bold">3</span>
                  </div>
                  <h3 className="font-medium mb-2">Validation</h3>
                  <p className="text-sm text-gray-400">
                    Data is validated against your Zoho Books setup
                  </p>
                </div>
                
                <div className="text-center">
                  <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-3">
                    <span className="text-primary font-bold">4</span>
                  </div>
                  <h3 className="font-medium mb-2">Bill Created</h3>
                  <p className="text-sm text-gray-400">
                    A new bill is automatically created in Zoho Books
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  )
}