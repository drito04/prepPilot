import {
  Document,
  Page,
  Text,
  View,
  Link,
  StyleSheet,
} from '@react-pdf/renderer';

import type { ReactNode } from 'react';
import type { ResumeData } from '../../api/resumeTypes';

const styles = StyleSheet.create({
  page: {
    paddingTop: 28,
    paddingBottom: 28,
    paddingHorizontal: 34,
    fontFamily: 'Helvetica',
    fontSize: 10,
    lineHeight: 1.3,
    color: '#222222',
  },
  header: {
    marginBottom: 10,
    textAlign: 'center',
  },
  name: {
    fontSize: 21,
    fontFamily: 'Helvetica-Bold',
    color: '#172B45',
    marginBottom: 5,
  },
  contact: {
    fontSize: 9,
    marginBottom: 3,
  },
  links: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 10,
    fontSize: 9,
  },
  link: {
    color: '#245B98',
    textDecoration: 'underline',
    fontSize: 9,
  },
  section: {
    marginBottom: 9,
  },
  heading: {
    fontSize: 11,
    fontFamily: 'Helvetica-Bold',
    color: '#172B45',
    borderBottomWidth: 0.7,
    borderBottomColor: '#64748B',
    paddingBottom: 3,
    marginBottom: 5,
  },
  entry: {
    marginBottom: 5,
  },
  bold: {
    fontFamily: 'Helvetica-Bold',
  },
  secondary: {
    fontSize: 9,
    color: '#444444',
  },
  description: {
    marginTop: 2,
  },
  bullet: {
    marginBottom: 3,
    paddingLeft: 5,
  },
  skillRow: {
    marginBottom: 3,
  },
});

function clean(value: unknown): string {
  return typeof value === 'string'
    ? value.trim()
    : '';
}

function cleanList(values: unknown): string[] {
  if (!Array.isArray(values)) return [];

  const seen = new Set<string>();

  return values
    .map(clean)
    .filter((value) => {
      const key = value.toLowerCase();

      if (!key || seen.has(key)) return false;

      seen.add(key);
      return true;
    });
}

function join(
  values: unknown[],
  separator = ' | '
): string {
  return values
    .map(clean)
    .filter(Boolean)
    .join(separator);
}

function safeUrl(value: unknown): string {
  const text = clean(value);

  if (!text) return '';

  try {
    const url = new URL(
      /^[a-z][a-z0-9+.-]*:/i.test(text)
        ? text
        : `https://${text}`
    );

    return ['http:', 'https:'].includes(url.protocol)
      ? url.href
      : '';
  } catch {
    return '';
  }
}

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text
        style={styles.heading}
        minPresenceAhead={25}
      >
        {title.toUpperCase()}
      </Text>

      {children}
    </View>
  );
}

function ProfessionalLink({
  label,
  value,
}: {
  label: string;
  value: unknown;
}) {
  const url = safeUrl(value);

  if (!url) return null;

  return (
    <Link src={url} style={styles.link}>
      {label}
    </Link>
  );
}

function Description({
  value,
}: {
  value: unknown;
}) {
  const text = clean(value);

  if (!text) return null;

  return (
    <Text style={styles.description}>
      {text}
    </Text>
  );
}

function SkillRow({
  label,
  values,
}: {
  label: string;
  values: string[];
}) {
  if (values.length === 0) return null;

  return (
    <Text style={styles.skillRow}>
      <Text style={styles.bold}>
        {label}: {' '}
      </Text>

      {values.join(', ')}
    </Text>
  );
}

export function ResumePDF({
  data,
}: {
  data: ResumeData;
}) {
  const personal = data.personalDetails;
  const technical = data.technicalSkills;

  const education = (data.education ?? []).filter(
    (item) =>
      item &&
      (clean(item.institution) || clean(item.degree))
  );

  const experience = (data.experience ?? []).filter(
    (item) =>
      item &&
      (clean(item.company) || clean(item.role))
  );

  const projects = (data.projects ?? []).filter(
    (item) => item && clean(item.title)
  );

  const certifications = (
    data.certifications ?? []
  ).filter(
    (item) => item && clean(item.name)
  );

  const responsibilities = (
    data.responsibilities ?? []
  ).filter(
    (item) => item && clean(item.role)
  );

  const languages = (data.languages ?? []).filter(
    (item) => item && clean(item.name)
  );

  const coursework = cleanList(data.coursework);
  const achievements = cleanList(data.achievements);

  const skillGroups = [
    {
      label: 'Programming Languages',
      values: cleanList(
        technical?.programmingLanguages
      ),
    },
    {
      label: 'Frameworks and Libraries',
      values: cleanList(
        technical?.frameworksAndLibraries
      ),
    },
    {
      label: 'Databases',
      values: cleanList(technical?.databases),
    },
    {
      label: 'Domain Skills',
      values: cleanList(technical?.domainSkills),
    },
    {
      label: 'Tools and Platforms',
      values: cleanList(
        technical?.toolsAndPlatforms
      ),
    },
    {
      label: 'Core Subjects',
      values: cleanList(technical?.coreSubjects),
    },
    {
      label: 'Soft Skills',
      values: cleanList(technical?.softSkills),
    },
  ];

  const categorizedSkills = new Set(
    skillGroups
      .flatMap((group) => group.values)
      .map((skill) => skill.toLowerCase())
  );

  const otherSkills = cleanList([
    ...cleanList(technical?.otherSkills),
    ...cleanList(data.skills),
  ]).filter(
    (skill) =>
      !categorizedSkills.has(skill.toLowerCase())
  );

  const allSkillGroups = [
    ...skillGroups,
    {
      label: 'Other Skills',
      values: otherSkills,
    },
  ].filter(
    (group) => group.values.length > 0
  );

  return (
    <Document
      title={`${clean(personal.fullName) || 'Student'} - Resume`}
      author={clean(personal.fullName)}
      subject="Engineering Placement Resume"
    >
      <Page size="A4" style={styles.page} wrap>

        <View style={styles.header}>

          <Text style={styles.name}>
            {clean(personal.fullName) || 'Student Name'}
          </Text>

          <Text style={styles.contact}>
            {join([
              personal.phone,
              personal.email,
              personal.location,
            ])}
          </Text>

          <View style={styles.links}>

            <ProfessionalLink
              label="LinkedIn"
              value={personal.linkedin}
            />

            <ProfessionalLink
              label="GitHub"
              value={personal.github}
            />

            <ProfessionalLink
              label="Portfolio"
              value={personal.portfolio}
            />

          </View>
        </View>

        {clean(data.summary) && (
          <Section title="Professional Summary">
            <Text>
              {clean(data.summary)}
            </Text>
          </Section>
        )}

        {education.length > 0 && (
          <Section title="Education">

            {education.map((item, index) => (
              <View key={index} style={styles.entry}>

                <Text style={styles.bold}>
                  {clean(item.institution)}
                </Text>

                <Text>
                  {join([
                    item.degree,
                    item.fieldOfStudy,
                  ])}
                </Text>

                <Text style={styles.secondary}>
                  {join([
                    join(
                      [item.startDate, item.endDate],
                      ' - '
                    ),
                    item.grade,
                  ])}
                </Text>

              </View>
            ))}

          </Section>
        )}

        {allSkillGroups.length > 0 && (
          <Section title="Technical and Professional Skills">

            {allSkillGroups.map((group) => (
              <SkillRow
                key={group.label}
                label={group.label}
                values={group.values}
              />
            ))}

          </Section>
        )}

        {experience.length > 0 && (
          <Section title="Experience and Internships">

            {experience.map((item, index) => (
              <View key={index} style={styles.entry}>

                <Text style={styles.bold}>
                  {join([item.role, item.company])}
                </Text>

                <Text style={styles.secondary}>
                  {join([
                    item.employmentType,
                    join(
                      [item.startDate, item.endDate],
                      ' - '
                    ),
                  ])}
                </Text>

                <Description
                  value={item.description}
                />

              </View>
            ))}

          </Section>
        )}

        {projects.length > 0 && (
          <Section title="Projects">

            {projects.map((item, index) => (
              <View key={index} style={styles.entry}>

                <Text style={styles.bold}>
                  {clean(item.title)}
                </Text>

                {clean(item.technologies) && (
                  <Text style={styles.secondary}>

                    <Text style={styles.bold}>
                      Technologies: {' '}
                    </Text>

                    {clean(item.technologies)}

                  </Text>
                )}

                <Description
                  value={item.description}
                />

                <ProfessionalLink
                  label="Project Link"
                  value={item.link}
                />

              </View>
            ))}

          </Section>
        )}

        {certifications.length > 0 && (
          <Section title="Certifications and Training">

            {certifications.map((item, index) => (
              <View key={index} style={styles.entry}>

                <Text style={styles.bold}>
                  {clean(item.name)}
                </Text>

                <Text style={styles.secondary}>
                  {join([item.issuer, item.date])}
                </Text>

                <ProfessionalLink
                  label="View Credential"
                  value={item.credentialUrl}
                />

              </View>
            ))}

          </Section>
        )}

        {coursework.length > 0 && (
          <Section title="Relevant Coursework">
            <Text>
              {coursework.join(', ')}
            </Text>
          </Section>
        )}

        {achievements.length > 0 && (
          <Section title="Achievements and Activities">

            {achievements.map((item, index) => (
              <Text key={index} style={styles.bullet}>
                {'- ' + item}
              </Text>
            ))}

          </Section>
        )}

        {responsibilities.length > 0 && (
          <Section title="Positions of Responsibility">

            {responsibilities.map((item, index) => (
              <View key={index} style={styles.entry}>

                <Text style={styles.bold}>
                  {join([
                    item.role,
                    item.organization,
                  ])}
                </Text>

                <Text style={styles.secondary}>
                  {join(
                    [item.startDate, item.endDate],
                    ' - '
                  )}
                </Text>

                <Description
                  value={item.description}
                />

              </View>
            ))}

          </Section>
        )}

        {languages.length > 0 && (
          <Section title="Spoken Languages">

            <Text>
              {languages.map((item) =>
                join(
                  [item.name, item.proficiency],
                  ' - '
                )
              ).join(', ')}
            </Text>

          </Section>
        )}

      </Page>
    </Document>
  );
}
