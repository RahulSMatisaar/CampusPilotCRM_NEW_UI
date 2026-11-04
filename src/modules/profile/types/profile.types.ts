// Response of GET /api/Counselor/{loginId}. Most fields can be null.
export interface CounselorProfile {
  id: number;
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
  mobileNumber?: string | null;
  emailId?: string | null;
  organizationId?: number | null;
  institute?: string | null;
  program?: string | null;
  course?: string | null;
  campus?: string | null;
  location?: string | null;
  state?: string | null;
  district?: string | null;
  city?: string | null;
  taluka?: string | null;
  pincode?: string | number | null;
  expertise?: string | null;
  roleType?: string | null;
  reportingManager?: string | null;
}
