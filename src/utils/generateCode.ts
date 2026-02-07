import prisma from "./prisma";

// Generates a display "employee id" (e.g. for welcome emails). Not stored in DB; User has no employeeId in schema.
export const generateEmployeeId = async (role: string): Promise<string> => {
  const prefix = `EMP-${role.substring(0, 2).toUpperCase()}`;
  const count = await prisma.user.count();
  return `${prefix}-${(count + 1).toString().padStart(3, "0")}`;
};

// Generic code generation utility
export const generateCode = async (
  prefix: string,
  tableName: string,
  fieldName: string,
  padding: number = 3
): Promise<string> => {
  let nextNumber = 1;
  let code: string;
  let exists = true;

  while (exists) {
    const paddedNumber = nextNumber.toString().padStart(padding, "0");
    code = `${prefix}-${paddedNumber}`;
    
    // Use dynamic query to check if code exists
    const result = await (prisma as any)[tableName].findFirst({
      where: { [fieldName]: code },
    });
    
    if (!result) {
      exists = false;
    } else {
      nextNumber++;
    }
  }

  return code!;
};