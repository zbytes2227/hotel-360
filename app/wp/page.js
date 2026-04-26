"use client"
import { useState, useEffect } from 'react';
import axios from 'axios';

export default function WhatsAppCampaign() {
  const [qrData, setQrData] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [jobStatus, setJobStatus] = useState('idle'); // 'idle', 'running', 'done', 'error'
  const [report, setReport] = useState([]);
  const [numbers, setNumbers] = useState('');
  const [message, setMessage] = useState('');
  const [minDelay, setMinDelay] = useState(5);
  const [maxDelay, setMaxDelay] = useState(25);
  const [sendMedia, setSendMedia] = useState(true); // poster.png is in /public

  // --- Fetch QR code ---
  useEffect(() => {
    if (isAuthenticated) return;

    const fetchQR = () => {
      axios.get('/api/whatsapp')
        .then(({ data }) => {
          if (data.qr) {
            setQrData(data.qr);
            setIsAuthenticated(false);
          } else {
            setIsAuthenticated(true);
          }
        })
        .catch(console.error);
    };

    // Initial fetch
    fetchQR();

    // Poll every 5 seconds until authenticated
    const interval = setInterval(fetchQR, 5000);
    return () => clearInterval(interval);
  }, [isAuthenticated]);

  // --- Submit campaign ---
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (jobStatus === 'running') return;

    const numbersArray = numbers
      .split(/[\n,; ]+/)
      .map(num => num.trim().replace(/[^0-9]/g, ''))
      .filter(num => num.length > 0);

    if (numbersArray.length === 0 || !message.trim()) {
      alert('Enter at least one valid number and a message!');
      return;
    }

    setJobStatus('running');
    setReport([]);

    try {
      const { data } = await axios.post('/api/whatsapp', {
        numbers: numbersArray,
        message: message.trim(),
        minDelay,
        maxDelay,
        sendMedia,
      });
      setReport(data.report || []);
      setJobStatus('done');
    } catch (err) {
      setJobStatus('error');
      alert(err.response?.data?.error || err.message);
    }
  };

  // --- Reset/Logout ---
  const resetSession = async () => {
    await axios.delete('/api/whatsapp'); // Optional: add a DELETE handler to your API to clear session
    setIsAuthenticated(false);
    window.location.reload();
  };

  return (
    <div style={{ maxWidth: '600px', margin: '20px auto', padding: '20px', fontFamily: 'sans-serif' }}>
      <h1>WhatsApp Campaign Tool</h1>

      {/* QR Code Section */}
      {!isAuthenticated ? (
        <div style={{ margin: '20px 0', textAlign: 'center' }}>
          <h3>Scan QR to Login</h3>
          {qrData ? <img src={qrData} alt="QR Code" style={{ maxWidth: '300px', margin: '10px auto' }} /> : 'Loading QR...'}
          <p>Open WhatsApp on your phone → Menu → Linked Devices → Scan QR</p>
        </div>
      ) : (
        <div style={{ margin: '20px 0' }}>
          <h3 style={{ color: 'green' }}>✓ WhatsApp logged in and ready</h3>
          <button onClick={resetSession} style={{ marginTop: '8px', padding: '6px 12px', background: '#f44336', color: 'white', border: 'none', borderRadius: '4px' }}>
            Logout / Reset
          </button>
        </div>
      )}

      <hr />

      {/* Campaign Form */}
      {isAuthenticated && (
        <form onSubmit={handleSubmit} style={{ marginTop: '20px' }}>
          <h3>Send Messages</h3>
          <div style={{ margin: '10px 0' }}>
            <label>Numbers (comma, space, or line-separated):</label>
            <textarea
              value={numbers}
              onChange={(e) => setNumbers(e.target.value)}
              placeholder="919999999999, 918888888888, ..."
              style={{ width: '100%', minHeight: '80px', marginTop: '6px' }}
              required
            />
          </div>

          <div style={{ margin: '10px 0' }}>
            <label>Message:</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Your message here..."
              style={{ width: '100%', minHeight: '60px', marginTop: '6px' }}
              required
            />
          </div>

          <div style={{ margin: '10px 0' }}>
            <label>Random delay between sends (seconds):</label>
            <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
              <input
                type="number"
                value={minDelay}
                onChange={(e) => setMinDelay(Math.max(1, parseInt(e.target.value) || 0))}
                style={{ width: '60px' }}
                min="1"
              />
              <span>to</span>
              <input
                type="number"
                value={maxDelay}
                onChange={(e) => setMaxDelay(Math.max(minDelay, parseInt(e.target.value) || minDelay))}
                style={{ width: '60px' }}
                min={minDelay}
              />
            </div>
          </div>

          <div style={{ margin: '10px 0' }}>
            <label>
              <input
                type="checkbox"
                checked={sendMedia}
                onChange={(e) => setSendMedia(e.target.checked)}
              />
              &nbsp;Send media (<code>poster.png</code> from <code>/public</code>)
            </label>
          </div>

          <button
            type="submit"
            disabled={jobStatus === 'running'}
            style={{ marginTop: '12px', padding: '8px 18px', background: jobStatus === 'running' ? '#9e9e9e' : '#2196f3', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
          >
            {jobStatus === 'running' ? 'Sending...' : 'Start Campaign'}
          </button>
        </form>
      )}

      {/* Status & Feedback */}
      <div style={{ marginTop: '20px' }}>
        {jobStatus === 'running' && <p style={{ color: '#1976d2' }}>Campaign is running. Please wait...</p>}
        {jobStatus === 'error' && <p style={{ color: '#d32f2f' }}>Error sending campaign!</p>}
        {jobStatus === 'done' && report.length > 0 && (
          <div>
            <h3>Campaign Report</h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '6px' }}>
              <thead>
                <tr>
                  <th style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'left' }}>Number</th>
                  <th style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'left' }}>Status</th>
                  <th style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'left' }}>Details</th>
                </tr>
              </thead>
              <tbody>
                {report.map((item, i) => (
                  <tr key={i}>
                    <td style={{ border: '1px solid #eee', padding: '8px' }}>{item.number}</td>
                    <td style={{ border: '1px solid #eee', padding: '8px', color: item.status === 'success' ? 'green' : 'red' }}>{item.status}</td>
                    <td style={{ border: '1px solid #eee', padding: '8px' }}>{item.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <hr />

      <p style={{ fontSize: '0.92em', color: '#666' }}>
        <b>Note:</b> Place <code>poster.png</code> in the <code>/public</code> folder to send media.
      </p>
    </div>
  );
}
