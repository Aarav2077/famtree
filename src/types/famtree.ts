export interface FamPerson {
  id: string;
  firstName: string;
  lastName: string;
  generation: number;
  x: number;
  y: number;
  isLiving: boolean;
  birthDate?: string;
  deathDate?: string;
  bio?: string;
  notifyBirthday: boolean;
  promptedBirthdayFor?: string;
  parentUnionId?: string;
}

export interface FamUnion {
  id: string;
  partner1Id: string;
  partner2Id?: string;
  type: 'married' | 'partnered' | 'divorced';
}

export interface FamTreeDoc {
  id: string;
  ownerUsername: string;
  title: string;
  updatedAt: string;
  people: Record<string, FamPerson>;
  unions: Record<string, FamUnion>;
}

export interface FamUser {
  id?: string;
  username: string;
  name: string;
  email: string;
}