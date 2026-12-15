package com.lomia.dao;
import com.lomia.utils.MybatisUtils;
import org.junit.Test;
import com.lomia.pojo.User;
import java.util.List;
import org.apache.ibatis.session.SqlSession;

public class UserTestDao {
    @Test
    public void test() {
//        1.获得SqlSession对象
        SqlSession sqlSession = MybatisUtils.getSqlSession();
//        2.方式一：执行sql
        UserMapper userMapper = sqlSession.getMapper(UserMapper.class);
        List<User> userList = userMapper.getUserList();
        for (User user : userList){
            System.out.println(user);
        }
//          方式二：不推荐，不够简洁
//        List<User> userList = sqlSession.selectList("com.lomia.dao.UserDao.getUserList");
//            for(User user : userList)
//                System.out.println(user);


        sqlSession.close();
    }

//    查询
    @Test
    public void getUserById(){
        SqlSession sqlSession = MybatisUtils.getSqlSession();
        UserMapper mapper = sqlSession.getMapper(UserMapper.class);
        User user = mapper.getUserById(1);
        System.out.println(user);
        sqlSession.close();
    }
}
