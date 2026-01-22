import prisma from "./prisma";

export const generateEmployeeId = async (role: string): Promise<string> => {
  const prefix = `EMP-${role.substring(0, 2).toUpperCase()}`;
  let nextNumber = 1;
  let id: string;
  let exists = true;

  while (exists) {
    id = `${prefix}-${nextNumber}`;
    const user = await prisma.user.findUnique({ where: { employeeId: id } });
    if (!user) {
      exists = false;
    } else {
      nextNumber++;
    }
  }

  return id!;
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