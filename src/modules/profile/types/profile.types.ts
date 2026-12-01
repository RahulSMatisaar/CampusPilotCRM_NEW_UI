// Response of GET /api/Counselor/{loginId}. Most fields can be null.
export interface CounselorProfile {
  id: number;
  // Display code from the numbering scheme (e.g. CNS-2627-0001). The URL still uses the numeric id.
  personCode?: string | null;
  employeeId?: string | number | null;
  capacity?: string | number | null;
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
  roleTypeId?: number | null;
  reportingManager?: string | null;
  reportingManagerId?: number | null;
}
