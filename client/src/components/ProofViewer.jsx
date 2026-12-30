import React from 'react';
import { ExternalLink, FileText, Video, Image as ImageIcon } from 'lucide-react';

export function ProofViewer({ proofUrl, proofType, externalLink, title = 'Proof', compact = false }) {
  const hasUpload = Boolean(proofUrl);
  const resolvedUrl = proofUrl || externalLink;
  if (!hasUpload && !externalLink) return null;

  const isLocalFile = hasUpload && proofUrl.startsWith('/uploads/');
  const detectedType = proofType || (
    /\.(pdf)(\?|$)/i.test(resolvedUrl) ? 'pdf'
      : /\.(mp4|webm|mov)(\?|$)/i.test(resolvedUrl) ? 'video'
        : /\.(jpg|jpeg|png|webp|gif|svg)(\?|$)/i.test(resolvedUrl) ? 'image'
          : 'link'
  );

  return (
    <div className="flex-col gap-2">
      {detectedType === 'image' && isLocalFile && (
        <div className={`proof-media ${compact ? 'compact' : ''}`}>
          <img src={proofUrl} alt={title} loading="lazy" />
        </div>
      )}
      {detectedType === 'video' && isLocalFile && (
        <div className={`proof-media ${compact ? 'compact' : ''}`}>
          {compact ? (
            <div className="flex items-center justify-between" style={{ padding: '0.9rem', background: 'rgba(124,58,237,0.12)' }}>
              <span className="flex items-center gap-2 text-sm"><Video size={16} color="#c084fc" /> Video Proof Attached</span>
              <span className="badge badge-purple">Watch</span>
            </div>
          ) : (
            <video src={proofUrl} controls preload="metadata" />
          )}
        </div>
      )}
      {detectedType === 'pdf' && isLocalFile && (
        <div className={`proof-media ${compact ? 'compact' : ''}`}>
          {compact ? (
            <div className="flex items-center justify-between" style={{ padding: '0.9rem', background: 'rgba(124,58,237,0.12)' }}>
              <span className="flex items-center gap-2 text-sm"><FileText size={16} color="#c084fc" /> PDF Proof Attached</span>
              <a href={proofUrl} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">Open</a>
            </div>
          ) : (
            <div>
              <iframe src={proofUrl} title={title} />
              <div className="flex items-center justify-between" style={{ padding: '0.6rem 0.8rem', borderTop: '1px solid var(--border)' }}>
                <span className="text-xs text-muted flex items-center gap-1"><FileText size={14} /> PDF Document Proof</span>
                <a href={proofUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
                  Open in new tab <ExternalLink size={13} />
                </a>
              </div>
            </div>
          )}
        </div>
      )}
      {externalLink && (
        <a
          href={externalLink}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-sm"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', wordBreak: 'break-all' }}
        >
          <ExternalLink size={14} />
          {compact ? 'External proof link' : externalLink}
        </a>
      )}
      {!hasUpload && detectedType === 'image' && externalLink && (
        <div className="flex items-center gap-1 text-xs text-muted"><ImageIcon size={13} /> Linked proof</div>
      )}
    </div>
  );
}
