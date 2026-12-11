import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateForumCommentDto {
  @ApiProperty({
    description:
      'Nội dung lời giải hoặc bình luận thảo luận (hỗ trợ định dạng KaTeX/LaTeX trong cặp dấu $...$ hoặc $$...$$)',
    example:
      "Ta có đạo hàm $y' = 3x^2 - 6mx + 3(2m - 1) = 3(x - 1)(x - 2m + 1)$. Để hàm số đồng biến thì...",
  })
  @IsNotEmpty({
    message: 'Nội dung lời giải hoặc bình luận không được để trống',
  })
  @IsString({ message: 'Nội dung phải là chuỗi ký tự' })
  content: string;

  @ApiPropertyOptional({
    description:
      'ID của bình luận cha nếu đây là phản hồi lồng Cấp 2. Để trống nếu đây là lời giải chính Cấp 1.',
    example: 'forum-seed-post-01-comment-accepted-01',
    nullable: true,
  })
  @IsOptional()
  @IsString({ message: 'parentId phải là chuỗi ID hợp lệ' })
  parentId?: string | null;

  @ApiPropertyOptional({
    description: 'Alias snake_case của parentId',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  parent_id?: string | null;

  @ApiPropertyOptional({
    description:
      'ID của người dùng được phản hồi trực tiếp (@mention) trong luồng thảo luận Cấp 2.',
    example: 'seed-teacher-01',
    nullable: true,
  })
  @IsOptional()
  @IsString({ message: 'replyToUserId phải là chuỗi ID hợp lệ' })
  replyToUserId?: string | null;

  @ApiPropertyOptional({
    description: 'Alias snake_case của replyToUserId',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  reply_to_user_id?: string | null;

  @ApiPropertyOptional({
    description:
      'Danh sách URL ảnh đính kèm (ảnh chụp bài giải hoặc tài liệu đã upload lên Cloudinary)',
    example: [
      'https://res.cloudinary.com/demo/image/upload/v1/schoolify_forum/bai-giai-1.jpg',
    ],
    type: [String],
    nullable: true,
  })
  @IsOptional()
  @IsArray({ message: 'attachments phải là một mảng chuỗi URL' })
  @IsString({
    each: true,
    message: 'Mỗi đường dẫn đính kèm phải là chuỗi ký tự',
  })
  attachments?: string[] | null;

  @ApiPropertyOptional({
    description:
      'ID của người đăng bình luận (dùng khi test trực tiếp trên Swagger UI không kèm Bearer Token)',
    example: 'seed-student-01',
  })
  @IsOptional()
  @IsString()
  authorId?: string;

  @ApiPropertyOptional({
    description: 'Alias snake_case của authorId',
  })
  @IsOptional()
  @IsString()
  author_id?: string;

  @ApiPropertyOptional({
    description: 'Alias userId',
  })
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional({
    description: 'Alias user_id',
  })
  @IsOptional()
  @IsString()
  user_id?: string;

  @ApiPropertyOptional({
    description: 'Tên hiển thị người bình luận (hỗ trợ đồng bộ chế độ offline)',
  })
  @IsOptional()
  @IsString()
  authorName?: string;

  @ApiPropertyOptional({
    description: 'Ảnh đại diện người bình luận (hỗ trợ đồng bộ chế độ offline)',
  })
  @IsOptional()
  @IsString()
  authorAvatar?: string;
}
