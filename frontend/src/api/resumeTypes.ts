export interface PersonalDetails {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  portfolio: string;
}

export interface Education {
  institution: string;
  degree: string;
  fieldOfStudy: string;
  startDate: string;
  endDate: string;
  grade: string;
}

export interface Experience {
  company: string;
  role: string;
  employmentType: string;
  startDate: string;
  endDate: string;
  description: string;
}

export interface Project {
  title: string;
  technologies: string;
  description: string;
  link: string;
}

export interface Certification {
  name: string;
  issuer: string;
  date: string;
  credentialUrl: string;
}

export interface Language {
  name: string;
  proficiency: string;
}

export interface ResumeData {
  personalDetails: PersonalDetails;
  summary: string;
  education: Education[];
  skills: string[];
  experience: Experience[];
  projects: Project[];
  certifications: Certification[];
  achievements: string[];
  languages: Language[];
}

export interface ResumeRequest {
  resumeData: ResumeData;
}

export interface ResumeResponse {
  exists: boolean;
  resumeData: Partial<{
    [K in keyof ResumeData]: ResumeData[K] | null;
  }>;
  version: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export function createEmptyResume(
  fullName = '',
  email = ''
): ResumeData {
  return {
    personalDetails: {
      fullName,
      email,
      phone: '',
      location: '',
      linkedin: '',
      github: '',
      portfolio: '',
    },
    summary: '',
    education: [],
    skills: [],
    experience: [],
    projects: [],
    certifications: [],
    achievements: [],
    languages: [],
  };
}
