import React from 'react';
import {
  AtSign,
  Award,
  BookOpen,
  Briefcase,
  Clock,
  Flag,
  FolderGit2,
  Globe,
  GraduationCap,
  HeartHandshake,
  Languages,
  Linkedin,
  Mail,
  MapPin,
  Phone,
  Rocket,
  Sparkles,
  User,
} from 'lucide-react';
import type { ResumeContent, ResumeDesign, SectionKey } from '../../types/resume';
import { safeHref, safeImageSrc, SECTION_META, TEMPLATES } from '../../lib/defaults';

interface ResumeTemplateEngineProps {
  content: ResumeContent;
  design: ResumeDesign;
  sectionOrder: SectionKey[];
  hiddenSections: SectionKey[];
  className?: string;
}

const FONT_CSS: Record<ResumeDesign['fontFamily'], string> = {
  Manrope: '"Manrope", system-ui, sans-serif',
  'Plus Jakarta Sans': '"Plus Jakarta Sans", system-ui, sans-serif',
  'DM Sans': '"DM Sans", system-ui, sans-serif',
  'Source Serif 4': '"Source Serif 4", Georgia, serif',
  Lora: '"Lora", Georgia, serif',
  'JetBrains Mono': '"JetBrains Mono", ui-monospace, monospace',
};

const MARGIN_PAD: Record<ResumeDesign['margin'], string> = {
  narrow: '28px 30px',
  normal: '40px 44px',
  wide: '52px 58px',
};

const FONT_SCALE: Record<ResumeDesign['fontSize'], { base: string; name: string; title: string; heading: string }> = {
  compact: { base: '10.2px', name: '22px', title: '12px', heading: '10.5px' },
  standard: { base: '11.4px', name: '26px', title: '13.5px', heading: '11.5px' },
  relaxed: { base: '12.6px', name: '29px', title: '14.5px', heading: '12.5px' },
};

const LINE_HEIGHT: Record<ResumeDesign['lineSpacing'], string> = {
  tight: '1.35',
  normal: '1.5',
  airy: '1.68',
};

const SECTION_GAP: Record<ResumeDesign['sectionSpacing'], string> = {
  compact: '14px',
  normal: '20px',
  spacious: '28px',
};

/**
 * Reusable, multi-template rendering engine driving all 7 templates
 * (Minimal ATS, Corporate, Creative, Fresher, Executive, Developer, Modern Profile).
 */
function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (!/^[0-9a-f]{6}$/i.test(full)) return `rgba(110, 133, 230, ${alpha})`;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const LANGUAGE_DOTS: Record<string, number> = {
  Native: 5,
  Fluent: 5,
  Professional: 4,
  Conversational: 3,
  Basic: 2,
};

const MODERN_SECTION_ICON: Record<SectionKey, React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
  personal: Mail,
  summary: User,
  experience: Briefcase,
  education: GraduationCap,
  skills: Rocket,
  strengths: Sparkles,
  projects: FolderGit2,
  myTime: Clock,
  certifications: Award,
  languages: Languages,
  awards: Flag,
  internships: Briefcase,
  volunteer: HeartHandshake,
  books: BookOpen,
  publications: BookOpen,
};

function getPhotoRadius(style?: ResumeDesign['photoStyle'], fallback = '10px'): string {
  if (style === 'circle') return '999px';
  if (style === 'square') return '4px';
  if (style === 'rounded') return '12px';
  return fallback;
}

function getBackgroundCss(
  style: ResumeDesign['backgroundStyle'],
  accent: string,
  secondary: string
): React.CSSProperties {
  switch (style) {
    case 'subtle-grid':
      return {
        backgroundImage: `linear-gradient(to right, ${hexToRgba(accent, 0.05)} 1px, transparent 1px), linear-gradient(to bottom, ${hexToRgba(accent, 0.05)} 1px, transparent 1px)`,
        backgroundSize: '20px 20px',
      };
    case 'soft-dots':
      return {
        backgroundImage: `radial-gradient(${hexToRgba(accent, 0.14)} 1px, transparent 1px)`,
        backgroundSize: '14px 14px',
      };
    case 'top-band':
      return {
        backgroundImage: `linear-gradient(to bottom, ${accent} 0, ${accent} 6px, transparent 6px)`,
      };
    case 'corner-wave':
      return {
        backgroundImage: `radial-gradient(circle at 100% 0%, ${hexToRgba(accent, 0.11)} 0%, transparent 34%), radial-gradient(circle at 0% 100%, ${hexToRgba(secondary, 0.09)} 0%, transparent 28%)`,
      };
    default:
      return {};
  }
}

function renderMyTimeDonut(
  items: NonNullable<ResumeContent['myTime']>,
  accent: string,
  secondary: string,
  inverse = false
) {
  const clean = items.filter((i) => i.label.trim() && i.percentage > 0);
  if (clean.length === 0) return null;
  const total = clean.reduce((sum, i) => sum + i.percentage, 0) || 100;
  const colors = inverse
    ? ['#FFFFFF', hexToRgba('#FFFFFF', 0.72), hexToRgba('#FFFFFF', 0.48), hexToRgba('#FFFFFF', 0.3), secondary]
    : [accent, secondary, hexToRgba(accent, 0.58), hexToRgba(secondary, 0.55), '#64748B', '#94A3B8'];
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="resume-entry" style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
      <svg width="88" height="88" viewBox="0 0 88 88" style={{ flexShrink: 0, WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
        <circle cx="44" cy="44" r={radius} fill="none" stroke={inverse ? hexToRgba('#FFFFFF', 0.18) : '#E2E8F0'} strokeWidth="12" />
        {clean.map((slice, idx) => {
          const frac = slice.percentage / total;
          const dash = frac * circumference;
          const currentOffset = offset;
          offset += dash;
          return (
            <circle
              key={slice.id}
              cx="44"
              cy="44"
              r={radius}
              fill="none"
              stroke={colors[idx % colors.length]}
              strokeWidth="12"
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-currentOffset}
              transform="rotate(-90 44 44)"
            />
          );
        })}
        <text
          x="44"
          y="47"
          textAnchor="middle"
          fontSize="10"
          fontWeight="700"
          fill={inverse ? '#FFFFFF' : '#1E293B'}
        >
          100%
        </text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1, minWidth: '120px' }}>
        {clean.map((slice, idx) => (
          <div key={slice.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '0.88em' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: inverse ? '#F1F5F9' : '#334155' }}>
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '2px',
                  backgroundColor: colors[idx % colors.length],
                  flexShrink: 0,
                  WebkitPrintColorAdjust: 'exact',
                  printColorAdjust: 'exact',
                }}
              />
              {slice.label}
            </span>
            <span style={{ fontWeight: 700, color: inverse ? '#FFFFFF' : '#0F172A', fontVariantNumeric: 'tabular-nums' }}>
              {Math.round((slice.percentage / total) * 100)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export const ResumeTemplateEngine: React.FC<ResumeTemplateEngineProps> = ({
  content,
  design,
  sectionOrder,
  hiddenSections,
  className = '',
}) => {
  const template = TEMPLATES.find((t) => t.id === design.templateId) ?? TEMPLATES[0];
  const accent = design.accentColor || template.defaultAccent;
  const secondary = design.secondaryColor || template.defaultSecondary || '#0F172A';
  const fontScale = FONT_SCALE[design.fontSize];
  const lineHeight = LINE_HEIGHT[design.lineSpacing];
  const sectionGap = SECTION_GAP[design.sectionSpacing];
  const padding = MARGIN_PAD[design.margin];
  const fontFamily = FONT_CSS[design.fontFamily];
  const photoSrc = design.showPhoto ? safeImageSrc(content.personal.photoUrl) : null;
  const bgCss = getBackgroundCss(design.backgroundStyle, accent, secondary);
  const mainRatio = Math.min(74, Math.max(58, design.columnRatio ?? (design.templateId === 'double-column' ? 62 : 66)));
  const sideRatio = 100 - mainRatio;

  const isVisible = (key: SectionKey) => !hiddenSections.includes(key);

  // Order sections intelligently for Fresher template if user kept default order
  const effectiveOrder: SectionKey[] =
    design.templateId === 'fresher'
      ? [
          ...sectionOrder.filter((s) => s === 'personal' || s === 'summary' || s === 'education' || s === 'projects' || s === 'internships' || s === 'skills'),
          ...sectionOrder.filter((s) => !['personal', 'summary', 'education', 'projects', 'internships', 'skills'].includes(s)),
        ]
      : sectionOrder;

  const contactItems: Array<{ label: string; href?: string }> = [];
  if (content.personal.email.trim()) contactItems.push({ label: content.personal.email.trim(), href: `mailto:${content.personal.email.trim()}` });
  if (content.personal.phone.trim()) contactItems.push({ label: content.personal.phone.trim(), href: `tel:${content.personal.phone.trim()}` });
  if (content.personal.location.trim()) contactItems.push({ label: content.personal.location.trim() });
  if (content.personal.linkedin.trim()) {
    const href = safeHref(content.personal.linkedin);
    contactItems.push({ label: content.personal.linkedin.replace(/^https?:\/\//i, ''), href: href ?? undefined });
  }
  if (content.personal.github.trim()) {
    const href = safeHref(content.personal.github);
    contactItems.push({ label: content.personal.github.replace(/^https?:\/\//i, ''), href: href ?? undefined });
  }
  if (content.personal.portfolio.trim()) {
    const href = safeHref(content.personal.portfolio);
    contactItems.push({ label: content.personal.portfolio.replace(/^https?:\/\//i, ''), href: href ?? undefined });
  }

  const renderSectionHeading = (key: SectionKey, customLabel?: string) => {
    const label = customLabel ?? SECTION_META[key].label;
    const isExec = template.layoutStyle === 'executive-serif';
    const isDev = template.layoutStyle === 'developer-mono';
    const isCorp = template.layoutStyle === 'corporate-band';
    const isFresher = template.layoutStyle === 'fresher-card';

    return (
      <div
        className="resume-section-heading"
        style={{
          marginBottom: '8px',
          paddingBottom: isCorp || isExec ? '4px' : isDev ? '3px' : '4px',
          borderBottom: isExec
            ? `1.5px solid ${accent}`
            : isCorp
            ? `1px solid ${accent}`
            : isDev
            ? `1px dashed ${accent}`
            : isFresher
            ? `2px solid ${accent}`
            : `1px solid #E2E8F0`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: isExec && design.headerAlignment === 'center' ? 'center' : 'space-between',
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: fontScale.heading,
            fontWeight: 700,
            letterSpacing: isExec ? '0.09em' : isDev ? '0.04em' : '0.07em',
            textTransform: 'uppercase',
            color: accent,
            fontFamily: isDev ? FONT_CSS['JetBrains Mono'] : fontFamily,
          }}
        >
          {label}
        </h3>
      </div>
    );
  };

  const hasSectionData = (key: SectionKey): boolean => {
    switch (key) {
      case 'personal':
        return false;
      case 'summary':
        return content.summary.trim().length > 0;
      case 'experience':
        return content.experience.length > 0;
      case 'education':
        return content.education.length > 0;
      case 'skills':
        return (
          content.skills.technical.length > 0 ||
          content.skills.soft.length > 0 ||
          content.skills.industry.length > 0
        );
      case 'projects':
        return content.projects.length > 0;
      case 'strengths':
        return (content.strengths?.length ?? 0) > 0;
      case 'myTime':
        return (content.myTime?.length ?? 0) > 0;
      case 'certifications':
        return content.certifications.length > 0;
      case 'languages':
        return content.languages.length > 0;
      case 'awards':
        return content.awards.length > 0;
      case 'internships':
        return content.internships.length > 0;
      case 'volunteer':
        return content.volunteer.length > 0;
      case 'books':
        return (content.books?.length ?? 0) > 0;
      case 'publications':
        return content.publications.length > 0;
    }
  };

  const renderSectionBody = (key: SectionKey) => {
    switch (key) {
      case 'summary':
        return (
          <p style={{ margin: 0, color: '#334155', lineHeight, textAlign: template.layoutStyle === 'executive-serif' && design.headerAlignment === 'center' ? 'center' : 'left' }}>
            {content.summary}
          </p>
        );

      case 'experience':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {content.experience.map((exp) => (
              <div key={exp.id} className="resume-entry">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap' }}>
                  <div>
                    <span style={{ fontWeight: 700, color: '#0F172A' }}>{exp.position || 'Role Title'}</span>
                    {exp.company && (
                      <span style={{ color: accent, fontWeight: 600 }}> · {exp.company}</span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.9em', color: '#475569', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    {[exp.startDate, exp.current ? 'Present' : exp.endDate].filter(Boolean).join(' – ')}
                    {exp.location ? ` · ${exp.location}` : ''}
                  </div>
                </div>
                {exp.responsibilities && (
                  <p style={{ margin: '3px 0 0 0', color: '#334155', lineHeight }}>{exp.responsibilities}</p>
                )}
                {exp.achievements.filter((a) => a.trim()).length > 0 && (
                  <ul style={{ margin: '5px 0 0 0', paddingLeft: '16px', color: '#1E293B', lineHeight }}>
                    {exp.achievements
                      .filter((a) => a.trim())
                      .map((ach, idx) => (
                        <li key={idx} style={{ marginBottom: '2px' }}>
                          {ach}
                        </li>
                      ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        );

      case 'education':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {content.education.map((edu) => (
              <div key={edu.id} className="resume-entry">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap' }}>
                  <div>
                    <span style={{ fontWeight: 700, color: '#0F172A' }}>
                      {[edu.degree, edu.fieldOfStudy].filter(Boolean).join(' in ') || 'Degree'}
                    </span>
                    {edu.institution && <span style={{ color: '#475569' }}> · {edu.institution}</span>}
                  </div>
                  <div style={{ fontSize: '0.9em', color: '#475569', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    {[edu.graduationYear, edu.grade].filter(Boolean).join(' · ')}
                  </div>
                </div>
                {edu.notes && <p style={{ margin: '2px 0 0 0', color: '#475569', fontSize: '0.94em' }}>{edu.notes}</p>}
              </div>
            ))}
          </div>
        );

      case 'skills': {
        const groups = [
          { label: 'Technical', items: content.skills.technical },
          { label: 'Industry', items: content.skills.industry },
          { label: 'Soft Skills', items: content.skills.soft },
        ].filter((g) => g.items.length > 0);
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            {groups.map((group) => (
              <div key={group.label} className="resume-entry" style={{ color: '#1E293B', lineHeight }}>
                <span style={{ fontWeight: 700, color: '#0F172A' }}>{group.label}: </span>
                <span style={{ color: '#334155' }}>{group.items.join(' · ')}</span>
              </div>
            ))}
          </div>
        );
      }

      case 'projects':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {content.projects.map((proj) => {
              const href = safeHref(proj.link);
              return (
                <div key={proj.id} className="resume-entry">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, color: '#0F172A' }}>{proj.name || 'Project Name'}</span>
                    {proj.link && (
                      href ? (
                        <a href={href} target="_blank" rel="noopener noreferrer" style={{ color: accent, fontSize: '0.9em', textDecoration: 'underline' }}>
                          {proj.link.replace(/^https?:\/\//i, '')}
                        </a>
                      ) : (
                        <span style={{ color: '#475569', fontSize: '0.9em' }}>{proj.link}</span>
                      )
                    )}
                  </div>
                  {proj.technologies.length > 0 && (
                    <div style={{ fontSize: '0.9em', color: accent, fontWeight: 600, marginTop: '1px' }}>
                      {proj.technologies.join(' · ')}
                    </div>
                  )}
                  {proj.description && <p style={{ margin: '3px 0 0 0', color: '#334155', lineHeight }}>{proj.description}</p>}
                  {proj.highlights.filter((h) => h.trim()).length > 0 && (
                    <ul style={{ margin: '4px 0 0 0', paddingLeft: '16px', color: '#1E293B', lineHeight }}>
                      {proj.highlights.filter((h) => h.trim()).map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        );

      case 'certifications':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {content.certifications.map((cert) => {
              const href = safeHref(cert.credentialUrl);
              return (
                <div key={cert.id} className="resume-entry" style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <div>
                    <span style={{ fontWeight: 700, color: '#0F172A' }}>{cert.name}</span>
                    {cert.issuer && <span style={{ color: '#475569' }}> · {cert.issuer}</span>}
                    {href && (
                      <a href={href} target="_blank" rel="noopener noreferrer" style={{ marginLeft: '6px', color: accent, textDecoration: 'underline', fontSize: '0.9em' }}>
                        Verify
                      </a>
                    )}
                  </div>
                  <span style={{ color: '#475569', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{cert.year}</span>
                </div>
              );
            })}
          </div>
        );

      case 'languages':
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', color: '#334155' }}>
            {content.languages.map((lang) => (
              <span key={lang.id} className="resume-entry">
                <strong style={{ color: '#0F172A' }}>{lang.name}</strong> ({lang.proficiency})
              </span>
            ))}
          </div>
        );

      case 'awards':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            {content.awards.map((awd) => (
              <div key={awd.id} className="resume-entry">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span>
                    <strong style={{ color: '#0F172A' }}>{awd.title}</strong>
                    {awd.issuer ? <span style={{ color: '#475569' }}> · {awd.issuer}</span> : null}
                  </span>
                  <span style={{ color: '#475569', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{awd.year}</span>
                </div>
                {awd.description && <p style={{ margin: '2px 0 0 0', color: '#334155', fontSize: '0.94em' }}>{awd.description}</p>}
              </div>
            ))}
          </div>
        );

      case 'internships':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {content.internships.map((item) => (
              <div key={item.id} className="resume-entry">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span>
                    <strong style={{ color: '#0F172A' }}>{item.role}</strong>
                    {item.company ? <span style={{ color: accent, fontWeight: 600 }}> · {item.company}</span> : null}
                  </span>
                  <span style={{ color: '#475569', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    {[item.startDate, item.endDate].filter(Boolean).join(' – ')}
                  </span>
                </div>
                {item.summary && <p style={{ margin: '3px 0 0 0', color: '#334155' }}>{item.summary}</p>}
                {item.achievements.filter((a) => a.trim()).length > 0 && (
                  <ul style={{ margin: '4px 0 0 0', paddingLeft: '16px', color: '#1E293B' }}>
                    {item.achievements.filter((a) => a.trim()).map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        );

      case 'volunteer':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {content.volunteer.map((v) => (
              <div key={v.id} className="resume-entry">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span>
                    <strong style={{ color: '#0F172A' }}>{v.role}</strong>
                    {v.organization ? <span style={{ color: '#475569' }}> · {v.organization}</span> : null}
                  </span>
                  <span style={{ color: '#475569', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{v.dates}</span>
                </div>
                {v.description && <p style={{ margin: '2px 0 0 0', color: '#334155' }}>{v.description}</p>}
              </div>
            ))}
          </div>
        );

      case 'publications':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {content.publications.map((p) => {
              const href = safeHref(p.url);
              return (
                <div key={p.id} className="resume-entry" style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <div>
                    <strong style={{ color: '#0F172A' }}>{p.title}</strong>
                    <span style={{ color: '#475569' }}> · {p.type}{p.venueOrContext ? ` · ${p.venueOrContext}` : ''}</span>
                    {href && (
                      <a href={href} target="_blank" rel="noopener noreferrer" style={{ marginLeft: '6px', color: accent, textDecoration: 'underline', fontSize: '0.9em' }}>
                        Link
                      </a>
                    )}
                  </div>
                  <span style={{ color: '#475569', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{p.year}</span>
                </div>
              );
            })}
          </div>
        );

      case 'strengths':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {(content.strengths ?? []).map((st) => (
              <div key={st.id} className="resume-entry">
                <div style={{ fontWeight: 700, color: '#0F172A' }}>{st.title || 'Core Strength'}</div>
                {st.description && <p style={{ margin: '2px 0 0 0', color: '#475569', fontSize: '0.92em', lineHeight }}>{st.description}</p>}
              </div>
            ))}
          </div>
        );

      case 'myTime':
        return renderMyTimeDonut(content.myTime ?? [], accent, secondary, false);

      case 'books':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {(content.books ?? []).map((b) => (
              <div key={b.id} className="resume-entry">
                <strong style={{ color: '#0F172A' }}>{b.title}</strong>
                {b.authorOrProvider && <span style={{ color: '#475569' }}> · {b.authorOrProvider}</span>}
              </div>
            ))}
          </div>
        );

      default:
        return null;
    }
  };

  // Double Column Layout (Enhancv-style 62/38 split with right accent sidebar)
  if (template.layoutStyle === 'double-column') {
    const sidebarKeys: SectionKey[] = ['strengths', 'skills', 'myTime', 'awards', 'languages', 'certifications', 'books', 'publications'];
    const mainKeys = effectiveOrder.filter((k) => k !== 'personal' && !sidebarKeys.includes(k) && isVisible(k) && hasSectionData(k));
    const activeSidebarKeys = sidebarKeys.filter((k) => isVisible(k) && hasSectionData(k));
    const dcPad = design.margin === 'narrow' ? '28px 30px' : design.margin === 'wide' ? '46px 50px' : '36px 40px';
    const printExact: React.CSSProperties = { WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' };

    const renderDcHeading = (key: SectionKey) => (
      <div className="resume-section-heading" style={{ marginBottom: '9px', paddingBottom: '4px', borderBottom: `2px solid ${accent}` }}>
        <h3 style={{ margin: 0, fontSize: fontScale.heading, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', color: secondary }}>
          {SECTION_META[key].label}
        </h3>
      </div>
    );

    return (
      <div
        className={`resume-page-sheet ${className}`}
        style={{
          fontFamily,
          fontSize: fontScale.base,
          lineHeight,
          color: '#1E293B',
          backgroundColor: '#FFFFFF',
          ...bgCss,
          width: design.pageSize === 'A4' ? '210mm' : '8.5in',
          minHeight: design.pageSize === 'A4' ? '297mm' : '11in',
          padding: dcPad,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: sectionGap,
        }}
      >
        {/* Full-width Header */}
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '20px', paddingBottom: '12px', borderBottom: `1px solid #E2E8F0` }}>
          <div style={{ flex: 1 }}>
            <h1 style={{ margin: 0, fontSize: `calc(${fontScale.name} * 1.12)`, fontWeight: 800, letterSpacing: '-0.02em', color: secondary, lineHeight: 1.1 }}>
              {content.personal.fullName || 'Your Name'}
            </h1>
            {content.personal.title && (
              <div style={{ marginTop: '4px', fontSize: fontScale.title, fontWeight: 700, color: accent }}>
                {content.personal.title}
              </div>
            )}
            {contactItems.length > 0 && (
              <div style={{ marginTop: '8px', display: 'flex', flexWrap: 'wrap', gap: '4px 12px', fontSize: '0.88em', color: '#475569' }}>
                {contactItems.map((item, idx) =>
                  item.href ? (
                    <a key={idx} href={item.href} target="_blank" rel="noopener noreferrer" style={{ color: '#334155', textDecoration: 'none' }}>
                      {item.label}
                    </a>
                  ) : (
                    <span key={idx}>{item.label}</span>
                  )
                )}
              </div>
            )}
          </div>
          {photoSrc && (
            <img
              src={photoSrc}
              alt={content.personal.fullName || 'Profile photo'}
              referrerPolicy="no-referrer"
              style={{
                width: '82px',
                height: '82px',
                borderRadius: getPhotoRadius(design.photoStyle, '999px'),
                objectFit: 'cover',
                border: `2.5px solid ${accent}`,
                flexShrink: 0,
              }}
            />
          )}
        </header>

        {/* Two Columns: Main Left / Sidebar Right */}
        <div style={{ display: 'grid', gridTemplateColumns: `${mainRatio}% ${sideRatio}%`, gap: '26px', alignItems: 'start' }}>
          <main style={{ display: 'flex', flexDirection: 'column', gap: sectionGap }}>
            {mainKeys.map((key) => (
              <section key={key}>
                {renderDcHeading(key)}
                {renderSectionBody(key)}
              </section>
            ))}
          </main>

          <aside style={{ display: 'flex', flexDirection: 'column', gap: sectionGap, paddingLeft: '20px', borderLeft: '1px solid #E2E8F0' }}>
            {activeSidebarKeys.map((key) => (
              <section key={key}>
                {renderDcHeading(key)}
                {key === 'skills' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {[
                      { label: 'Technical', items: content.skills.technical },
                      { label: 'Industry', items: content.skills.industry },
                      { label: 'Soft', items: content.skills.soft },
                    ]
                      .filter((g) => g.items.length > 0)
                      .map((g) => (
                        <div key={g.label}>
                          <div style={{ fontSize: '0.84em', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>{g.label}</div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                            {g.items.map((skill) => (
                              <span
                                key={skill}
                                style={{
                                  ...printExact,
                                  fontSize: '0.85em',
                                  padding: '2px 7px',
                                  borderRadius: '4px',
                                  backgroundColor: hexToRgba(accent, 0.1),
                                  color: secondary,
                                  fontWeight: 600,
                                }}
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                  </div>
                ) : key === 'languages' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {content.languages.map((lang) => {
                      const filled = LANGUAGE_DOTS[lang.proficiency] ?? 4;
                      return (
                        <div key={lang.id} className="resume-entry" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '0.9em' }}>
                          <span style={{ fontWeight: 700, color: '#0F172A' }}>{lang.name}</span>
                          <span style={{ display: 'inline-flex', gap: '3px' }}>
                            {[1, 2, 3, 4, 5].map((dot) => (
                              <span key={dot} style={{ ...printExact, width: '7px', height: '7px', borderRadius: '999px', backgroundColor: dot <= filled ? accent : '#CBD5E1' }} />
                            ))}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  renderSectionBody(key)
                )}
              </section>
            ))}
          </aside>
        </div>
      </div>
    );
  }

  // Elegant Layout (Rich solid-color left sidebar with crisp white text + serif main)
  if (template.layoutStyle === 'elegant') {
    const sidebarKeys: SectionKey[] = ['skills', 'languages', 'strengths', 'myTime', 'certifications', 'books'];
    const mainKeys = effectiveOrder.filter((k) => k !== 'personal' && !sidebarKeys.includes(k) && isVisible(k) && hasSectionData(k));
    const activeSidebarKeys = sidebarKeys.filter((k) => isVisible(k) && hasSectionData(k));
    const printExact: React.CSSProperties = { WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' };

    return (
      <div
        className={`resume-page-sheet ${className}`}
        style={{
          fontFamily,
          fontSize: fontScale.base,
          lineHeight,
          color: '#1E293B',
          backgroundColor: '#FFFFFF',
          width: design.pageSize === 'A4' ? '210mm' : '8.5in',
          minHeight: design.pageSize === 'A4' ? '297mm' : '11in',
          display: 'grid',
          gridTemplateColumns: `${sideRatio}% ${mainRatio}%`,
          boxSizing: 'border-box',
        }}
      >
        <aside
          style={{
            ...printExact,
            backgroundColor: accent,
            color: '#F8FAFC',
            padding: '38px 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
          }}
        >
          {photoSrc && (
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <img
                src={photoSrc}
                alt={content.personal.fullName || 'Profile photo'}
                referrerPolicy="no-referrer"
                style={{
                  width: '104px',
                  height: '104px',
                  borderRadius: getPhotoRadius(design.photoStyle, '999px'),
                  objectFit: 'cover',
                  border: '3px solid rgba(255,255,255,0.45)',
                }}
              />
            </div>
          )}

          {contactItems.length > 0 && (
            <section>
              <h3 style={{ margin: '0 0 8px 0', fontSize: fontScale.heading, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#FFFFFF', borderBottom: '1px solid rgba(255,255,255,0.28)', paddingBottom: '4px' }}>
                Contact
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '0.89em', color: 'rgba(248,250,252,0.92)', wordBreak: 'break-word' }}>
                {contactItems.map((item, i) =>
                  item.href ? (
                    <a key={i} href={item.href} target="_blank" rel="noopener noreferrer" style={{ color: 'rgba(248,250,252,0.92)', textDecoration: 'none' }}>
                      {item.label}
                    </a>
                  ) : (
                    <span key={i}>{item.label}</span>
                  )
                )}
              </div>
            </section>
          )}

          {activeSidebarKeys.map((key) => (
            <section key={key}>
              <h3 style={{ margin: '0 0 8px 0', fontSize: fontScale.heading, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#FFFFFF', borderBottom: '1px solid rgba(255,255,255,0.28)', paddingBottom: '4px' }}>
                {SECTION_META[key].label}
              </h3>
              {key === 'skills' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.9em', color: 'rgba(248,250,252,0.92)' }}>
                  {[
                    { label: 'Technical', items: content.skills.technical },
                    { label: 'Industry', items: content.skills.industry },
                    { label: 'Soft', items: content.skills.soft },
                  ]
                    .filter((g) => g.items.length > 0)
                    .map((g) => (
                      <div key={g.label}>
                        <div style={{ fontWeight: 700, color: '#FFFFFF', marginBottom: '2px' }}>{g.label}</div>
                        <div style={{ lineHeight: 1.55 }}>{g.items.join(' · ')}</div>
                      </div>
                    ))}
                </div>
              ) : key === 'languages' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.9em' }}>
                  {content.languages.map((lang) => {
                    const filled = LANGUAGE_DOTS[lang.proficiency] ?? 4;
                    return (
                      <div key={lang.id} className="resume-entry" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                        <span style={{ fontWeight: 600, color: '#FFFFFF' }}>{lang.name}</span>
                        <span style={{ display: 'inline-flex', gap: '3px' }}>
                          {[1, 2, 3, 4, 5].map((dot) => (
                            <span key={dot} style={{ ...printExact, width: '6.5px', height: '6.5px', borderRadius: '999px', backgroundColor: dot <= filled ? '#FFFFFF' : 'rgba(255,255,255,0.28)' }} />
                          ))}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : key === 'strengths' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.9em' }}>
                  {(content.strengths ?? []).map((st) => (
                    <div key={st.id} className="resume-entry">
                      <div style={{ fontWeight: 700, color: '#FFFFFF' }}>{st.title}</div>
                      {st.description && <div style={{ color: 'rgba(248,250,252,0.85)', fontSize: '0.92em', marginTop: '1px' }}>{st.description}</div>}
                    </div>
                  ))}
                </div>
              ) : key === 'myTime' ? (
                renderMyTimeDonut(content.myTime ?? [], accent, secondary, true)
              ) : key === 'books' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '0.88em', color: 'rgba(248,250,252,0.9)' }}>
                  {(content.books ?? []).map((b) => (
                    <div key={b.id} className="resume-entry">
                      <strong style={{ color: '#FFFFFF' }}>{b.title}</strong>
                      {b.authorOrProvider ? ` — ${b.authorOrProvider}` : ''}
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ color: 'rgba(248,250,252,0.9)', fontSize: '0.9em' }}>
                  {content.certifications.map((cert) => (
                    <div key={cert.id} style={{ marginBottom: '5px' }}>
                      <strong style={{ color: '#FFFFFF' }}>{cert.name}</strong>
                      {cert.year ? ` (${cert.year})` : ''}
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </aside>

        <main style={{ ...bgCss, padding: '42px 38px', display: 'flex', flexDirection: 'column', gap: sectionGap }}>
          <header style={{ paddingBottom: '12px', borderBottom: `2px solid ${secondary}` }}>
            <h1 style={{ margin: 0, fontSize: `calc(${fontScale.name} * 1.15)`, fontWeight: 700, letterSpacing: '-0.015em', color: '#0F172A', lineHeight: 1.1 }}>
              {content.personal.fullName || 'Your Name'}
            </h1>
            {content.personal.title && (
              <div style={{ marginTop: '5px', fontSize: fontScale.title, fontWeight: 600, color: secondary, letterSpacing: '0.03em' }}>
                {content.personal.title}
              </div>
            )}
          </header>

          {mainKeys.map((key) => (
            <section key={key}>
              <div className="resume-section-heading" style={{ marginBottom: '8px', paddingBottom: '4px', borderBottom: '1px solid #CBD5E1' }}>
                <h3 style={{ margin: 0, fontSize: fontScale.heading, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: accent }}>
                  {SECTION_META[key].label}
                </h3>
              </div>
              {renderSectionBody(key)}
            </section>
          ))}
        </main>
      </div>
    );
  }

  // Timeline Layout (Career progression rail with milestone dots)
  if (template.layoutStyle === 'timeline') {
    const activeSections = effectiveOrder.filter((k) => k !== 'personal' && isVisible(k) && hasSectionData(k));
    const printExact: React.CSSProperties = { WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' };

    return (
      <div
        className={`resume-page-sheet ${className}`}
        style={{
          fontFamily,
          fontSize: fontScale.base,
          lineHeight,
          color: '#111827',
          backgroundColor: '#FFFFFF',
          ...bgCss,
          width: design.pageSize === 'A4' ? '210mm' : '8.5in',
          minHeight: design.pageSize === 'A4' ? '297mm' : '11in',
          padding,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: sectionGap,
        }}
      >
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', borderBottom: `2px solid ${accent}`, paddingBottom: '14px' }}>
          <div style={{ flex: 1 }}>
            <h1 style={{ margin: 0, fontSize: fontScale.name, fontWeight: 800, color: secondary, letterSpacing: '-0.02em' }}>
              {content.personal.fullName || 'Your Name'}
            </h1>
            {content.personal.title && (
              <div style={{ marginTop: '3px', fontSize: fontScale.title, fontWeight: 600, color: accent }}>
                {content.personal.title}
              </div>
            )}
            {contactItems.length > 0 && (
              <div style={{ marginTop: '8px', display: 'flex', flexWrap: 'wrap', gap: '4px 10px', fontSize: '0.9em', color: '#475569' }}>
                {contactItems.map((item, idx) => (
                  <React.Fragment key={idx}>
                    {idx > 0 && <span aria-hidden="true" style={{ color: '#94A3B8' }}>·</span>}
                    {item.href ? (
                      <a href={item.href} target="_blank" rel="noopener noreferrer" style={{ color: '#334155', textDecoration: 'none' }}>
                        {item.label}
                      </a>
                    ) : (
                      <span>{item.label}</span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>
          {photoSrc && (
            <img
              src={photoSrc}
              alt={content.personal.fullName || 'Profile photo'}
              referrerPolicy="no-referrer"
              style={{ width: '74px', height: '74px', borderRadius: getPhotoRadius(design.photoStyle, '999px'), objectFit: 'cover', border: `2px solid ${accent}` }}
            />
          )}
        </header>

        {activeSections.map((key) => (
          <section key={key}>
            <div className="resume-section-heading" style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
              <span style={{ ...printExact, width: '10px', height: '10px', borderRadius: '999px', backgroundColor: accent, flexShrink: 0 }} />
              <h3 style={{ margin: 0, fontSize: fontScale.heading, fontWeight: 800, letterSpacing: '0.07em', textTransform: 'uppercase', color: secondary }}>
                {SECTION_META[key].label}
              </h3>
              <span style={{ flex: 1, height: '1px', backgroundColor: '#E2E8F0' }} />
            </div>

            {key === 'experience' ? (
              <div style={{ position: 'relative', marginLeft: '4px', paddingLeft: '18px', borderLeft: `2px solid ${hexToRgba(accent, 0.28)}`, display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {content.experience.map((exp) => (
                  <div key={exp.id} className="resume-entry" style={{ position: 'relative' }}>
                    <span
                      style={{
                        ...printExact,
                        position: 'absolute',
                        left: '-24px',
                        top: '5px',
                        width: '10px',
                        height: '10px',
                        borderRadius: '999px',
                        backgroundColor: '#FFFFFF',
                        border: `2.5px solid ${accent}`,
                        boxSizing: 'border-box',
                      }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap' }}>
                      <div>
                        <strong style={{ color: '#0F172A' }}>{exp.position || 'Role Title'}</strong>
                        {exp.company && <span style={{ color: accent, fontWeight: 600 }}> · {exp.company}</span>}
                      </div>
                      <span style={{ fontSize: '0.88em', fontWeight: 600, color: accent, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {[exp.startDate, exp.current ? 'Present' : exp.endDate].filter(Boolean).join(' – ')}
                      </span>
                    </div>
                    {exp.location && <div style={{ fontSize: '0.86em', color: '#64748B', marginTop: '1px' }}>{exp.location}</div>}
                    {exp.responsibilities && <p style={{ margin: '4px 0 0 0', color: '#334155', lineHeight }}>{exp.responsibilities}</p>}
                    {exp.achievements.filter((a) => a.trim()).length > 0 && (
                      <ul style={{ margin: '4px 0 0 0', paddingLeft: '16px', color: '#1E293B', lineHeight }}>
                        {exp.achievements.filter((a) => a.trim()).map((ach, idx) => (
                          <li key={idx} style={{ marginBottom: '2px' }}>{ach}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            ) : key === 'education' ? (
              <div style={{ position: 'relative', marginLeft: '4px', paddingLeft: '18px', borderLeft: `2px solid ${hexToRgba(accent, 0.28)}`, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {content.education.map((edu) => (
                  <div key={edu.id} className="resume-entry" style={{ position: 'relative' }}>
                    <span style={{ ...printExact, position: 'absolute', left: '-23px', top: '5px', width: '8px', height: '8px', borderRadius: '999px', backgroundColor: accent }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap' }}>
                      <span>
                        <strong style={{ color: '#0F172A' }}>{[edu.degree, edu.fieldOfStudy].filter(Boolean).join(' in ') || 'Degree'}</strong>
                        {edu.institution && <span style={{ color: '#475569' }}> · {edu.institution}</span>}
                      </span>
                      <span style={{ fontSize: '0.88em', color: '#475569', fontVariantNumeric: 'tabular-nums' }}>
                        {[edu.graduationYear, edu.grade].filter(Boolean).join(' · ')}
                      </span>
                    </div>
                    {edu.notes && <p style={{ margin: '2px 0 0 0', color: '#64748B', fontSize: '0.9em' }}>{edu.notes}</p>}
                  </div>
                ))}
              </div>
            ) : (
              renderSectionBody(key)
            )}
          </section>
        ))}
      </div>
    );
  }

  // Ivy League Layout (Classic Harvard-style centered academic/institutional serif)
  if (template.layoutStyle === 'ivy-league') {
    const activeSections = effectiveOrder.filter((k) => k !== 'personal' && isVisible(k) && hasSectionData(k));
    return (
      <div
        className={`resume-page-sheet ${className}`}
        style={{
          fontFamily,
          fontSize: fontScale.base,
          lineHeight,
          color: '#111827',
          backgroundColor: '#FFFFFF',
          width: design.pageSize === 'A4' ? '210mm' : '8.5in',
          minHeight: design.pageSize === 'A4' ? '297mm' : '11in',
          padding,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: sectionGap,
        }}
      >
        <header style={{ textAlign: 'center', paddingBottom: '10px', borderBottom: `1px solid ${accent}` }}>
          <h1 style={{ margin: 0, fontSize: `calc(${fontScale.name} * 1.08)`, fontWeight: 700, letterSpacing: '0.03em', color: accent }}>
            {content.personal.fullName || 'Your Name'}
          </h1>
          {content.personal.title && (
            <div style={{ marginTop: '3px', fontSize: fontScale.title, fontStyle: 'italic', color: '#374151' }}>
              {content.personal.title}
            </div>
          )}
          {contactItems.length > 0 && (
            <div style={{ marginTop: '6px', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '3px 8px', fontSize: '0.9em', color: '#374151' }}>
              {contactItems.map((item, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && <span aria-hidden="true">|</span>}
                  {item.href ? (
                    <a href={item.href} target="_blank" rel="noopener noreferrer" style={{ color: '#374151', textDecoration: 'none' }}>
                      {item.label}
                    </a>
                  ) : (
                    <span>{item.label}</span>
                  )}
                </React.Fragment>
              ))}
            </div>
          )}
        </header>

        {activeSections.map((key) => (
          <section key={key}>
            <div className="resume-section-heading" style={{ marginBottom: '7px', paddingBottom: '2px', borderBottom: `1px solid ${accent}` }}>
              <h3 style={{ margin: 0, fontSize: fontScale.heading, fontWeight: 700, letterSpacing: '0.09em', textTransform: 'uppercase', color: accent }}>
                {SECTION_META[key].label}
              </h3>
            </div>
            {renderSectionBody(key)}
          </section>
        ))}
      </div>
    );
  }

  // Stylish Layout (Geometric corner wash, bold split header, skill chips)
  if (template.layoutStyle === 'stylish') {
    const activeSections = effectiveOrder.filter((k) => k !== 'personal' && isVisible(k) && hasSectionData(k));
    const printExact: React.CSSProperties = { WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' };
    return (
      <div
        className={`resume-page-sheet ${className}`}
        style={{
          fontFamily,
          fontSize: fontScale.base,
          lineHeight,
          color: '#1E293B',
          backgroundColor: '#FFFFFF',
          ...bgCss,
          width: design.pageSize === 'A4' ? '210mm' : '8.5in',
          minHeight: design.pageSize === 'A4' ? '297mm' : '11in',
          padding,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: sectionGap,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Crisp diagonal top-right accent bar */}
        <div
          aria-hidden="true"
          style={{
            ...printExact,
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '6px',
            background: `linear-gradient(90deg, ${accent} 0%, ${secondary} 100%)`,
          }}
        />
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '20px', paddingTop: '6px', paddingBottom: '12px', borderBottom: '1px solid #E2E8F0' }}>
          <div style={{ flex: 1 }}>
            <h1 style={{ margin: 0, fontSize: `calc(${fontScale.name} * 1.15)`, fontWeight: 800, color: '#0F172A', letterSpacing: '-0.025em', lineHeight: 1.1 }}>
              {content.personal.fullName || 'Your Name'}
            </h1>
            {content.personal.title && (
              <div style={{ marginTop: '5px', fontSize: fontScale.title, fontWeight: 700, color: accent }}>
                {content.personal.title}
              </div>
            )}
            {contactItems.length > 0 && (
              <div style={{ marginTop: '8px', display: 'flex', flexWrap: 'wrap', gap: '4px 12px', fontSize: '0.89em', color: '#475569' }}>
                {contactItems.map((item, idx) =>
                  item.href ? (
                    <a key={idx} href={item.href} target="_blank" rel="noopener noreferrer" style={{ color: '#334155', textDecoration: 'none' }}>
                      {item.label}
                    </a>
                  ) : (
                    <span key={idx}>{item.label}</span>
                  )
                )}
              </div>
            )}
          </div>
          {photoSrc && (
            <img
              src={photoSrc}
              alt={content.personal.fullName || 'Profile photo'}
              referrerPolicy="no-referrer"
              style={{
                width: '78px',
                height: '78px',
                borderRadius: getPhotoRadius(design.photoStyle, '14px'),
                objectFit: 'cover',
                border: `2px solid ${hexToRgba(accent, 0.35)}`,
                flexShrink: 0,
              }}
            />
          )}
        </header>

        {activeSections.map((key) => (
          <section key={key}>
            <div className="resume-section-heading" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <span style={{ ...printExact, width: '6px', height: '16px', borderRadius: '2px', backgroundColor: secondary, flexShrink: 0 }} />
              <h3 style={{ margin: 0, fontSize: fontScale.heading, fontWeight: 800, letterSpacing: '0.07em', textTransform: 'uppercase', color: accent }}>
                {SECTION_META[key].label}
              </h3>
            </div>
            {key === 'skills' ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                {[...content.skills.technical, ...content.skills.industry, ...content.skills.soft].map((s) => (
                  <span
                    key={s}
                    style={{
                      ...printExact,
                      padding: '3px 9px',
                      borderRadius: '4px',
                      fontSize: '0.88em',
                      fontWeight: 600,
                      backgroundColor: hexToRgba(accent, 0.08),
                      border: `1px solid ${hexToRgba(accent, 0.22)}`,
                      color: '#0F172A',
                    }}
                  >
                    {s}
                  </span>
                ))}
              </div>
            ) : key === 'strengths' ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '12px' }}>
                {(content.strengths ?? []).map((st) => (
                  <div key={st.id} className="resume-entry" style={{ padding: '8px 10px', borderRadius: '6px', backgroundColor: hexToRgba(secondary, 0.06), border: `1px solid ${hexToRgba(secondary, 0.16)}` }}>
                    <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '0.94em' }}>{st.title}</div>
                    {st.description && <p style={{ margin: '3px 0 0 0', fontSize: '0.84em', color: '#475569', lineHeight: 1.4 }}>{st.description}</p>}
                  </div>
                ))}
              </div>
            ) : (
              renderSectionBody(key)
            )}
          </section>
        ))}
      </div>
    );
  }

  // Modern Profile Two-Column Layout (organic circular photo backdrop, tinted title bar, icon badges, 5-dot language meters)
  if (template.layoutStyle === 'modern-profile') {
    const softTint = hexToRgba(accent, 0.24);
    const softBlob = hexToRgba(accent, 0.34);
    const badgeTint = hexToRgba(accent, 0.28);
    const initials = (content.personal.fullName || 'Your Name')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || '')
      .join('') || 'YN';

    const sidebarKeys: SectionKey[] = ['skills', 'strengths', 'myTime', 'awards', 'languages', 'certifications', 'books', 'publications'];
    const mainKeys: SectionKey[] = effectiveOrder.filter(
      (k) => k !== 'personal' && !sidebarKeys.includes(k) && isVisible(k) && hasSectionData(k)
    );
    const activeSidebarKeys = sidebarKeys.filter((k) => isVisible(k) && hasSectionData(k));

    const printColorStyle: React.CSSProperties = {
      WebkitPrintColorAdjust: 'exact',
      printColorAdjust: 'exact',
    };

    const renderModernHeading = (key: SectionKey, customLabel?: string) => {
      const Icon = MODERN_SECTION_ICON[key];
      const label = customLabel ?? (key === 'awards' ? 'KEY ACHIEVEMENTS' : SECTION_META[key].label);
      return (
        <div
          className="resume-section-heading"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '9px',
            marginBottom: '10px',
          }}
        >
          <span
            style={{
              ...printColorStyle,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '22px',
              height: '22px',
              borderRadius: '6px',
              backgroundColor: badgeTint,
              color: '#1E293B',
              flexShrink: 0,
            }}
          >
            <Icon size={12} strokeWidth={2.2} />
          </span>
          <h3
            style={{
              margin: 0,
              fontSize: fontScale.heading,
              fontWeight: 800,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: '#111827',
            }}
          >
            {label}
          </h3>
        </div>
      );
    };

    const modernContactRows: Array<{ icon: React.ComponentType<{ size?: number; strokeWidth?: number }>; label: string; href?: string }> = [];
    if (content.personal.phone.trim()) modernContactRows.push({ icon: Phone, label: content.personal.phone.trim(), href: `tel:${content.personal.phone.trim()}` });
    if (content.personal.email.trim()) modernContactRows.push({ icon: AtSign, label: content.personal.email.trim(), href: `mailto:${content.personal.email.trim()}` });
    if (content.personal.location.trim()) modernContactRows.push({ icon: MapPin, label: content.personal.location.trim() });
    if (content.personal.linkedin.trim()) {
      modernContactRows.push({
        icon: Linkedin,
        label: content.personal.linkedin.replace(/^https?:\/\//i, ''),
        href: safeHref(content.personal.linkedin) ?? undefined,
      });
    }
    if (content.personal.github.trim()) {
      modernContactRows.push({
        icon: Globe,
        label: content.personal.github.replace(/^https?:\/\//i, ''),
        href: safeHref(content.personal.github) ?? undefined,
      });
    }
    if (content.personal.portfolio.trim()) {
      modernContactRows.push({
        icon: Globe,
        label: content.personal.portfolio.replace(/^https?:\/\//i, ''),
        href: safeHref(content.personal.portfolio) ?? undefined,
      });
    }

    const padMap: Record<ResumeDesign['margin'], { outer: string; colGap: string }> = {
      narrow: { outer: '28px 28px', colGap: '24px' },
      normal: { outer: '38px 36px', colGap: '30px' },
      wide: { outer: '48px 46px', colGap: '34px' },
    };
    const modernPad = padMap[design.margin];

    const renderModernBody = (key: SectionKey) => {
      switch (key) {
        case 'summary':
          return (
            <p style={{ margin: 0, color: '#374151', lineHeight }}>
              {content.summary}
            </p>
          );

        case 'skills': {
          const groups = [
            { label: 'Technical', items: content.skills.technical },
            { label: 'Industry', items: content.skills.industry },
            { label: 'Soft Skills', items: content.skills.soft },
          ].filter((g) => g.items.length > 0);
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {groups.map((group) => (
                <div key={group.label} className="resume-entry">
                  <div style={{ fontWeight: 700, fontSize: '0.96em', color: '#111827', marginBottom: '4px' }}>
                    {group.label}
                  </div>
                  <div style={{ color: '#4B5563', fontSize: '0.92em', lineHeight: '1.62' }}>
                    {group.items.join(' · ')}
                  </div>
                </div>
              ))}
            </div>
          );
        }

        case 'awards':
          return (
            <ul style={{ margin: 0, paddingLeft: '15px', display: 'flex', flexDirection: 'column', gap: '10px', color: '#111827' }}>
              {content.awards.map((awd) => (
                <li key={awd.id} className="resume-entry" style={{ paddingLeft: '2px' }}>
                  <div style={{ fontWeight: 700, color: '#111827', lineHeight: 1.35 }}>
                    {awd.title}
                  </div>
                  {(awd.issuer || awd.year) && (
                    <div style={{ fontSize: '0.86em', color: '#6B7280', marginTop: '1px' }}>
                      {[awd.issuer, awd.year].filter(Boolean).join(' · ')}
                    </div>
                  )}
                  {awd.description && (
                    <p style={{ margin: '3px 0 0 0', fontSize: '0.9em', color: '#4B5563', lineHeight: 1.48 }}>
                      {awd.description}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          );

        case 'languages':
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {content.languages.map((lang) => {
                const filled = LANGUAGE_DOTS[lang.proficiency] ?? 4;
                return (
                  <div
                    key={lang.id}
                    className="resume-entry"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr auto auto',
                      alignItems: 'center',
                      gap: '8px',
                      fontSize: '0.9em',
                    }}
                  >
                    <span style={{ fontWeight: 700, textTransform: 'uppercase', color: '#111827', letterSpacing: '0.02em' }}>
                      {lang.name}
                    </span>
                    <span style={{ color: '#111827', fontWeight: 600, fontSize: '0.9em' }}>
                      {lang.proficiency}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }} aria-label={`${filled} of 5`}>
                      {[1, 2, 3, 4, 5].map((dot) => (
                        <span
                          key={dot}
                          style={{
                            ...printColorStyle,
                            width: '7px',
                            height: '7px',
                            borderRadius: '999px',
                            backgroundColor: dot <= filled ? accent : '#CBD5E1',
                          }}
                        />
                      ))}
                    </span>
                  </div>
                );
              })}
            </div>
          );

        case 'experience':
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {content.experience.map((exp) => (
                <div key={exp.id} className="resume-entry">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, color: '#111827', fontSize: '1.03em' }}>
                      {exp.company || 'Company Name'}
                    </span>
                    {exp.location && (
                      <span style={{ fontSize: '0.9em', color: '#4B5563', whiteSpace: 'nowrap' }}>
                        {exp.location}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap', marginTop: '2px' }}>
                    <span style={{ color: '#1F2937', fontWeight: 500 }}>
                      {exp.position || 'Role Title'}
                    </span>
                    <span style={{ fontSize: '0.9em', color: '#374151', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                      {[exp.startDate, exp.current ? 'Present' : exp.endDate].filter(Boolean).join(' – ')}
                    </span>
                  </div>
                  {exp.responsibilities && (
                    <p style={{ margin: '4px 0 0 0', color: '#4B5563', fontSize: '0.94em', lineHeight }}>
                      {exp.responsibilities}
                    </p>
                  )}
                  {exp.achievements.filter((a) => a.trim()).length > 0 && (
                    <ul style={{ margin: '5px 0 0 0', paddingLeft: '16px', color: '#374151', lineHeight }}>
                      {exp.achievements
                        .filter((a) => a.trim())
                        .map((ach, idx) => (
                          <li key={idx} style={{ marginBottom: '2.5px' }}>
                            {ach}
                          </li>
                        ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          );

        case 'education':
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>
              {content.education.map((edu) => (
                <div key={edu.id} className="resume-entry">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, color: '#111827', fontSize: '1.02em' }}>
                      {edu.institution || 'Institution'}
                    </span>
                    <span style={{ fontSize: '0.9em', color: '#4B5563', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                      {[edu.graduationYear, edu.grade].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  <div style={{ marginTop: '2px', color: '#374151' }}>
                    {[edu.degree, edu.fieldOfStudy].filter(Boolean).join(' in ') || 'Degree'}
                  </div>
                  {edu.notes && (
                    <p style={{ margin: '2px 0 0 0', color: '#6B7280', fontSize: '0.9em' }}>{edu.notes}</p>
                  )}
                </div>
              ))}
            </div>
          );

        default:
          return renderSectionBody(key);
      }
    };

    return (
      <div
        className={`resume-page-sheet ${className}`}
        style={{
          fontFamily,
          fontSize: fontScale.base,
          lineHeight,
          color: '#1F2937',
          backgroundColor: '#FFFFFF',
          ...bgCss,
          width: design.pageSize === 'A4' ? '210mm' : '8.5in',
          minHeight: design.pageSize === 'A4' ? '297mm' : '11in',
          padding: modernPad.outer,
          boxSizing: 'border-box',
          display: 'grid',
          gridTemplateColumns: `${sideRatio}% ${mainRatio}%`,
          columnGap: modernPad.colGap,
          rowGap: sectionGap,
          alignContent: 'start',
        }}
      >
        {/* Left Top: Organic Tinted Blob + Circular Photo */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: design.showPhoto ? '122px' : '40px' }}>
          {design.showPhoto ? (
            <div style={{ position: 'relative', width: '132px', height: '126px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg
                viewBox="0 0 180 170"
                aria-hidden="true"
                style={{
                  ...printColorStyle,
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                }}
              >
                <path
                  d="M28,88 C20,42 58,12 104,16 C148,20 172,56 164,98 C156,138 118,162 76,154 C38,147 34,126 28,88 Z"
                  fill={softBlob}
                />
              </svg>
              {photoSrc ? (
                <img
                  src={photoSrc}
                  alt={content.personal.fullName || 'Profile photo'}
                  referrerPolicy="no-referrer"
                  style={{
                    position: 'relative',
                    width: '104px',
                    height: '104px',
                    borderRadius: getPhotoRadius(design.photoStyle, '999px'),
                    objectFit: 'cover',
                    border: '3px solid #FFFFFF',
                  }}
                />
              ) : (
                <div
                  style={{
                    ...printColorStyle,
                    position: 'relative',
                    width: '104px',
                    height: '104px',
                    borderRadius: getPhotoRadius(design.photoStyle, '999px'),
                    backgroundColor: '#FFFFFF',
                    border: `2px solid ${accent}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '26px',
                    fontWeight: 700,
                    color: accent,
                    letterSpacing: '0.04em',
                  }}
                >
                  {initials}
                </div>
              )}
            </div>
          ) : (
            <div />
          )}
        </div>

        {/* Right Top: Name & Soft-Tinted Title Banner */}
        <header style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start', gap: '10px' }}>
          <h1
            style={{
              margin: 0,
              fontSize: `calc(${fontScale.name} * 1.18)`,
              lineHeight: 1.08,
              fontWeight: 400,
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
              color: '#1F2937',
            }}
          >
            {content.personal.fullName || 'Your Name'}
          </h1>
          {content.personal.title && (
            <div
              style={{
                ...printColorStyle,
                display: 'inline-block',
                padding: '6px 16px',
                borderRadius: '999px',
                backgroundColor: softTint,
                color: '#1E293B',
                fontSize: `calc(${fontScale.title} * 0.94)`,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
              }}
            >
              {content.personal.title}
            </div>
          )}
        </header>

        {/* Left Sidebar */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: sectionGap }}>
          {modernContactRows.length > 0 && (
            <section>
              {renderModernHeading('personal', 'CONTACTS')}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', fontSize: '0.9em', color: '#374151', wordBreak: 'break-word' }}>
                {modernContactRows.map((row, idx) => {
                  const RowIcon = row.icon;
                  return (
                    <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                      <span style={{ color: accent, marginTop: '2px', flexShrink: 0, display: 'inline-flex' }}>
                        <RowIcon size={12} strokeWidth={2.2} />
                      </span>
                      {row.href ? (
                        <a href={row.href} target="_blank" rel="noopener noreferrer" style={{ color: '#374151', textDecoration: 'none' }}>
                          {row.label}
                        </a>
                      ) : (
                        <span>{row.label}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {activeSidebarKeys.map((key) => (
            <section key={key}>
              {renderModernHeading(key)}
              {renderModernBody(key)}
            </section>
          ))}
        </aside>

        {/* Right Main Column */}
        <main style={{ display: 'flex', flexDirection: 'column', gap: sectionGap }}>
          {mainKeys.length === 0 ? (
            <div style={{ padding: '24px 0', color: '#64748B', fontStyle: 'italic' }}>
              Start adding summary, experience, and education details to populate this layout.
            </div>
          ) : (
            mainKeys.map((key) => (
              <section key={key}>
                {renderModernHeading(key)}
                {renderModernBody(key)}
              </section>
            ))
          )}
        </main>
      </div>
    );
  }

  // Creative Two-Column Layout (sidebar holds personal meta + skills + languages + certs)
  if (template.layoutStyle === 'creative-split') {
    const sidebarKeys: SectionKey[] = ['skills', 'strengths', 'myTime', 'languages', 'certifications', 'awards', 'books'];
    const mainKeys = effectiveOrder.filter((k) => k !== 'personal' && !sidebarKeys.includes(k) && isVisible(k) && hasSectionData(k));
    const activeSidebarKeys = sidebarKeys.filter((k) => isVisible(k) && hasSectionData(k));

    return (
      <div
        className={`resume-page-sheet ${className}`}
        style={{
          fontFamily,
          fontSize: fontScale.base,
          lineHeight,
          color: '#111827',
          backgroundColor: '#FFFFFF',
          width: design.pageSize === 'A4' ? '210mm' : '8.5in',
          minHeight: design.pageSize === 'A4' ? '297mm' : '11in',
          display: 'grid',
          gridTemplateColumns: `${sideRatio}% ${mainRatio}%`,
          boxSizing: 'border-box',
        }}
      >
        <aside
          style={{
            backgroundColor: '#F8FAFC',
            borderRight: `1px solid #E2E8F0`,
            padding: '36px 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
          }}
        >
          {photoSrc && (
            <img
              src={photoSrc}
              alt={content.personal.fullName || 'Profile photo'}
              referrerPolicy="no-referrer"
              style={{
                width: '84px',
                height: '84px',
                borderRadius: getPhotoRadius(design.photoStyle, '14px'),
                objectFit: 'cover',
                border: `2px solid ${accent}33`,
              }}
            />
          )}
          <div>
            <h1 style={{ margin: 0, fontSize: fontScale.name, lineHeight: 1.15, fontWeight: 800, color: '#0F172A' }}>
              {content.personal.fullName || 'Your Name'}
            </h1>
            {content.personal.title && (
              <div style={{ marginTop: '6px', fontSize: fontScale.title, fontWeight: 600, color: accent }}>
                {content.personal.title}
              </div>
            )}
          </div>
          {contactItems.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '0.92em', color: '#334155', wordBreak: 'break-word' }}>
              {contactItems.map((item, i) =>
                item.href ? (
                  <a key={i} href={item.href} target="_blank" rel="noopener noreferrer" style={{ color: '#334155', textDecoration: 'none' }}>
                    {item.label}
                  </a>
                ) : (
                  <span key={i}>{item.label}</span>
                )
              )}
            </div>
          )}
          {activeSidebarKeys.map((key) => (
            <section key={key}>
              {renderSectionHeading(key)}
              {renderSectionBody(key)}
            </section>
          ))}
        </aside>

        <main style={{ padding: '36px 34px', display: 'flex', flexDirection: 'column', gap: sectionGap }}>
          {mainKeys.map((key) => (
            <section key={key}>
              {renderSectionHeading(key)}
              {renderSectionBody(key)}
            </section>
          ))}
        </main>
      </div>
    );
  }

  // Single-column templates: Minimal ATS, Corporate, Fresher, Executive, Developer
  const isCentered = design.headerAlignment === 'center';
  const activeSections = effectiveOrder.filter((k) => k !== 'personal' && isVisible(k) && hasSectionData(k));
  const isCorp = template.layoutStyle === 'corporate-band';
  const isDev = template.layoutStyle === 'developer-mono';

  return (
    <div
      className={`resume-page-sheet ${className}`}
      style={{
        fontFamily,
        fontSize: fontScale.base,
        lineHeight,
        color: '#111827',
        backgroundColor: '#FFFFFF',
        ...bgCss,
        width: design.pageSize === 'A4' ? '210mm' : '8.5in',
        minHeight: design.pageSize === 'A4' ? '297mm' : '11in',
        padding,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        gap: sectionGap,
      }}
    >
      {/* Header */}
      <header
        style={{
          display: 'flex',
          flexDirection: isCentered ? 'column' : 'row',
          alignItems: isCentered ? 'center' : 'flex-start',
          justifyContent: 'space-between',
          gap: '16px',
          textAlign: isCentered ? 'center' : 'left',
          paddingBottom: isCorp ? '16px' : '12px',
          borderBottom: isCorp ? `2px solid ${accent}` : isDev ? `1px solid ${accent}` : '1px solid #CBD5E1',
        }}
      >
        <div style={{ flex: 1 }}>
          <h1
            style={{
              margin: 0,
              fontSize: fontScale.name,
              lineHeight: 1.15,
              fontWeight: 800,
              letterSpacing: '-0.02em',
              color: template.layoutStyle === 'executive-serif' ? accent : '#0F172A',
            }}
          >
            {content.personal.fullName || 'Your Name'}
          </h1>
          {content.personal.title && (
            <div style={{ marginTop: '4px', fontSize: fontScale.title, fontWeight: 600, color: accent }}>
              {content.personal.title}
            </div>
          )}
          {contactItems.length > 0 && (
            <div
              style={{
                marginTop: '8px',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: isCentered ? 'center' : 'flex-start',
                gap: '4px 10px',
                fontSize: '0.92em',
                color: '#475569',
              }}
            >
              {contactItems.map((item, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && <span aria-hidden="true" style={{ color: '#94A3B8' }}>·</span>}
                  {item.href ? (
                    <a href={item.href} target="_blank" rel="noopener noreferrer" style={{ color: '#334155', textDecoration: 'none' }}>
                      {item.label}
                    </a>
                  ) : (
                    <span>{item.label}</span>
                  )}
                </React.Fragment>
              ))}
            </div>
          )}
        </div>

        {photoSrc && (
          <img
            src={photoSrc}
            alt={content.personal.fullName || 'Profile photo'}
            referrerPolicy="no-referrer"
            style={{
              width: '74px',
              height: '74px',
              borderRadius: getPhotoRadius(design.photoStyle, '10px'),
              objectFit: 'cover',
              border: `1.5px solid #E2E8F0`,
              flexShrink: 0,
            }}
          />
        )}
      </header>

      {/* Dynamic Sections */}
      {activeSections.length === 0 ? (
        <div style={{ padding: '32px 0', color: '#64748B', textAlign: 'center', fontStyle: 'italic' }}>
          Start adding sections on the left to watch your resume update in real time.
        </div>
      ) : (
        activeSections.map((key) => (
          <section key={key}>
            {renderSectionHeading(key)}
            {renderSectionBody(key)}
          </section>
        ))
      )}
    </div>
  );
};
