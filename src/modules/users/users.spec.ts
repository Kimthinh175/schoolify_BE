import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: {
    user: {
      findMany: jest.Mock;
      count: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    userCredential: {
      create: jest.Mock;
      findUnique: jest.Mock;
      upsert: jest.Mock;
    };
    studentProfile: {
      update: jest.Mock;
      create: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  beforeEach(() => {
    prisma = {
      user: {
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      userCredential: {
        create: jest.fn(),
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
      studentProfile: {
        update: jest.fn(),
        create: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation((cb: any) => cb(prisma));
    service = new UsersService(prisma as any);
  });

  it('should map student_profile fields to root object in formatUserItem', () => {
    const formatted = service.formatUserItem({
      id: 'u1',
      fullname: 'Nguyễn Văn A',
      email: 'a@schoolify.edu.vn',
      role: 'USER',
      avatar_url: 'https://img/a.png',
      student_profile: {
        grade_level: 'Lớp 12',
        school_name: 'THPT Chu Văn An',
        province: 'Hà Nội',
        bio: 'Mục tiêu 27 điểm',
        equipped_frame: 'GOLD',
        points: 50,
        exam_points: 9,
        active_package: 'FREE',
      },
    });

    expect(formatted.appRole).toBe('STUDENT');
    expect(formatted.school_name).toBe('THPT Chu Văn An');
    expect(formatted.schoolName).toBe('THPT Chu Văn An');
    expect(formatted.province).toBe('Hà Nội');
    expect(formatted.equipped_frame).toBe('GOLD');
    expect(formatted.exam_points).toBe(9);
    expect(formatted.points).toBe(50);
  });

  it('should filter users by status in findAll', async () => {
    prisma.user.findMany.mockResolvedValueOnce([]);
    prisma.user.count.mockResolvedValueOnce(0);

    await service.findAll({ status: 'false', limit: 20 });
    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: false }),
      }),
    );
  });

  it('should normalize numeric grade_level when updating user profile', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      id: 'u1',
      role: 'USER',
      student_profile: { id: 'sp1' },
    });
    prisma.studentProfile.update.mockResolvedValueOnce({ id: 'sp1' });
    prisma.user.update.mockResolvedValueOnce({
      id: 'u1',
      fullname: 'Học sinh A',
      role: 'USER',
      student_profile: {
        id: 'sp1',
        grade_level: 'Lớp 11',
        school_name: 'THPT A',
      },
    });

    const updated = await service.updateUser('u1', {
      grade_level: 11,
      school_name: 'THPT A',
    });

    expect(prisma.studentProfile.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          grade_level: 'Lớp 11',
          school_name: 'THPT A',
        }),
      }),
    );
    expect(updated.grade_level).toBe('Lớp 11');
  });

  it('should initialize new student_profile with 0 Ngọc Tri Thức (points = 0) on create and updateUser', async () => {
    prisma.user.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'u-new',
        fullname: 'Học sinh mới',
        email: 'new@schoolify.edu.vn',
        role: 'USER',
        student_profile: { id: 'sp-new', points: 0, exam_points: 9 },
      });
    prisma.user.create.mockResolvedValueOnce({
      id: 'u-new',
      fullname: 'Học sinh mới',
      email: 'new@schoolify.edu.vn',
      role: 'USER',
    });
    prisma.userCredential.create.mockResolvedValueOnce({
      id: 'cred-new',
      user_id: 'u-new',
      password_hash: 'hashed',
    });
    prisma.studentProfile.create.mockResolvedValueOnce({
      id: 'sp-new',
      user_id: 'u-new',
      points: 0,
      exam_points: 9,
    });

    await service.create({
      fullname: 'Học sinh mới',
      email: 'new@schoolify.edu.vn',
      password_hash: 'hashed',
    });

    expect(prisma.userCredential.create).toHaveBeenCalledWith({
      data: {
        user_id: 'u-new',
        password_hash: 'hashed',
      },
    });
    expect(prisma.studentProfile.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        user_id: 'u-new',
        points: 0,
      }),
    });

    prisma.studentProfile.create.mockClear();
    prisma.user.findUnique.mockResolvedValueOnce({
      id: 'u-lazy',
      role: 'USER',
      student_profile: null,
    });
    prisma.studentProfile.create.mockResolvedValueOnce({ id: 'sp-lazy', points: 0 });
    prisma.user.update.mockResolvedValueOnce({
      id: 'u-lazy',
      fullname: 'Học sinh lazy',
      role: 'USER',
      student_profile: { id: 'sp-lazy', points: 0, exam_points: 9, grade_level: 'Lớp 12' },
    });

    await service.updateUser('u-lazy', { grade_level: 12 });
    expect(prisma.studentProfile.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        user_id: 'u-lazy',
        points: 0,
        exam_points: 9,
      }),
    });
  });

  it('should upsert password_hash into user_credentials via updatePasswordHash', async () => {
    prisma.userCredential.upsert.mockResolvedValueOnce({
      id: 'cred-1',
      user_id: 'u1',
      password_hash: 'new-hash',
    });

    await service.updatePasswordHash('u1', 'new-hash');
    expect(prisma.userCredential.upsert).toHaveBeenCalledWith({
      where: { user_id: 'u1' },
      update: { password_hash: 'new-hash' },
      create: { user_id: 'u1', password_hash: 'new-hash' },
    });
  });
});
